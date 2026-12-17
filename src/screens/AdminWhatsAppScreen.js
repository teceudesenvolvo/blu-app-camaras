import { Ionicons } from '@expo/vector-icons';
import { collection, deleteField, doc, onSnapshot, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import styled, { useTheme } from 'styled-components/native';
import { firestore, auth } from '../../services/firebaseConfig';
import { AuthContext } from '../context/AuthContext';
import { useMobileModules } from '../context/MobileModulesContext';
import { PortalBackground, PortalCard, PortalScreenHeader } from '../components/PortalScaffold';

const Page = styled.ScrollView.attrs({ contentContainerStyle: { padding: 18, paddingBottom: 36 } })`flex: 1;`;
const Tabs = styled.ScrollView.attrs({ horizontal: true, showsHorizontalScrollIndicator: false, contentContainerStyle: { gap: 8 } })`flex-grow: 0; margin-bottom: 16px;`;
const Tab = styled.TouchableOpacity`padding: 11px 15px; border-radius: 12px; background-color: ${({ active, theme }) => active ? theme.portal.button : theme.portal.card}; border-width: 1px; border-color: ${({ active, theme }) => active ? theme.portal.primary : theme.portal.border};`;
const TabText = styled.Text`color: ${({ active, theme }) => active ? theme.portal.buttonText : theme.portal.text}; font-size: 13px; font-weight: 800;`;
const Card = styled(PortalCard)`margin-bottom: 12px;`;
const SectionTitle = styled.Text`color: ${({ theme }) => theme.portal.text}; font-size: 17px; font-weight: 900; margin-bottom: 10px;`;
const Muted = styled.Text`color: ${({ theme }) => theme.portal.muted}; font-size: 13px; line-height: 19px;`;
const Notice = styled.Text`color: ${({ theme }) => theme.portal.danger || '#b42318'}; font-size: 13px; line-height: 19px; margin-bottom: 12px;`;
const MetricRow = styled.View`flex-direction: row; gap: 10px;`;
const Metric = styled.View`flex: 1; min-height: 90px; padding: 14px; border-radius: 12px; background-color: ${({ theme }) => theme.portal.background}; border-width: 1px; border-color: ${({ theme }) => theme.portal.border};`;
const MetricValue = styled.Text`font-size: 24px; font-weight: 900; color: ${({ theme }) => theme.portal.text}; margin-top: 5px;`;
const Row = styled.TouchableOpacity`flex-direction: row; align-items: center; padding: 13px 0; border-bottom-width: 1px; border-bottom-color: ${({ theme }) => theme.portal.border};`;
const RequestRow = styled.View`padding: 13px 0; border-bottom-width: 1px; border-bottom-color: ${({ theme }) => theme.portal.border};`;
const RowText = styled.View`flex: 1; margin-right: 12px;`;
const Name = styled.Text`color: ${({ theme }) => theme.portal.text}; font-size: 14px; font-weight: 800;`;
const Preview = styled.Text`color: ${({ theme }) => theme.portal.muted}; font-size: 12px; line-height: 17px; margin-top: 4px;`;
const Badge = styled.View`min-width: 22px; height: 22px; padding: 0 7px; border-radius: 11px; align-items: center; justify-content: center; background-color: ${({ theme }) => theme.portal.button};`;
const BadgeText = styled.Text`color: #fff; font-size: 11px; font-weight: 900;`;
const Pill = styled.View`align-self: flex-start; padding: 5px 9px; border-radius: 10px; background-color: ${({ theme }) => `${theme.portal.primary}18`}; margin-top: 8px;`;
const PillText = styled.Text`color: ${({ theme }) => theme.portal.primary}; font-size: 11px; font-weight: 800;`;
const Actions = styled.View`flex-direction: row; flex-wrap: wrap; gap: 8px; margin-top: 12px;`;
const Action = styled.TouchableOpacity`min-height: 42px; flex-direction: row; align-items: center; justify-content: center; gap: 7px; padding: 0 12px; border-radius: 10px; background-color: ${({ secondary, theme }) => secondary ? theme.portal.card : theme.portal.button}; border-width: 1px; border-color: ${({ secondary, theme }) => secondary ? theme.portal.border : theme.portal.primary}; opacity: ${({ disabled }) => disabled ? 0.55 : 1};`;
const ActionText = styled.Text`color: ${({ secondary, theme }) => secondary ? theme.portal.text : '#fff'}; font-size: 12px; font-weight: 800;`;
const Bubble = styled.View`align-self: ${({ mine }) => mine ? 'flex-end' : 'flex-start'}; max-width: 86%; padding: 10px 12px; margin: 5px 0; border-radius: 14px; background-color: ${({ mine, theme }) => mine ? theme.portal.button : theme.portal.background}; border-width: ${({ mine }) => mine ? 0 : 1}px; border-color: ${({ theme }) => theme.portal.border};`;
const BubbleText = styled.Text`color: ${({ mine, theme }) => mine ? '#fff' : theme.portal.text}; font-size: 14px; line-height: 20px;`;
const BubbleDate = styled.Text`color: ${({ mine, theme }) => mine ? 'rgba(255,255,255,.75)' : theme.portal.muted}; font-size: 10px; margin-top: 4px; text-align: right;`;
const Composer = styled.View`flex-direction: row; align-items: flex-end; padding-top: 10px; border-top-width: 1px; border-top-color: ${({ theme }) => theme.portal.border};`;
const Input = styled.TextInput`flex: 1; min-height: 44px; max-height: 110px; padding: 10px 12px; border-radius: 12px; border-width: 1px; border-color: ${({ theme }) => theme.portal.border}; background-color: ${({ theme }) => theme.portal.background}; color: ${({ theme }) => theme.portal.text};`;
const Send = styled.TouchableOpacity`width: 44px; height: 44px; margin-left: 8px; border-radius: 22px; align-items: center; justify-content: center; background-color: ${({ theme }) => theme.portal.button};`;
const Empty = styled.View`align-items: center; padding: 28px 12px;`;

const millis = value => value?.toMillis?.() || (value?.seconds ? value.seconds * 1000 : value ? new Date(value).getTime() || 0 : 0);
const dateLabel = value => millis(value) ? new Date(millis(value)).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

export default function AdminWhatsAppScreen({ navigation, route }) {
  const theme = useTheme();
  const { user } = useContext(AuthContext);
  const { canUseAdminApp } = useMobileModules();
  const [section, setSection] = useState(route?.params?.section === 'requests' ? 'requests' : route?.params?.section === 'conversations' ? 'conversations' : 'overview');
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [requests, setRequests] = useState([]);
  const [config, setConfig] = useState({});
  const [runtime, setRuntime] = useState({ status: 'disconnected' });
  const [selectedId, setSelectedId] = useState(route?.params?.conversationId || null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canUseAdminApp('whatsapp')) return undefined;
    let waiting = 5;
    const finishLoad = () => { waiting -= 1; if (waiting <= 0) setLoading(false); };
    const fail = label => err => { console.error(`Falha ao carregar ${label} do WhatsApp:`, err); setError('Não foi possível carregar os dados do WhatsApp. Verifique sua conexão e tente novamente.'); finishLoad(); };
    const unsubs = [
      onSnapshot(collection(firestore, 'whatsappConversations'), snap => { setConversations(snap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => millis(b.updatedAt) - millis(a.updatedAt))); finishLoad(); }, fail('conversas')),
      onSnapshot(collection(firestore, 'whatsappMessages'), snap => { setMessages(snap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => millis(a.createdAt) - millis(b.createdAt))); finishLoad(); }, fail('mensagens')),
      onSnapshot(collection(firestore, 'whatsappServiceRequests'), snap => { setRequests(snap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => millis(b.createdAt) - millis(a.createdAt))); finishLoad(); }, fail('solicitações')),
      onSnapshot(doc(firestore, 'whatsappSettings', 'config'), snap => setConfig(snap.exists() ? snap.data() : {}), fail('configuração')),
      onSnapshot(doc(firestore, 'whatsappRuntime', 'session'), snap => setRuntime(snap.exists() ? snap.data() : { status: 'disconnected' }), fail('sessão')),
    ];
    return () => unsubs.forEach(stop => stop());
  }, [canUseAdminApp]);

  const current = useMemo(() => conversations.find(item => item.id === selectedId), [conversations, selectedId]);
  const thread = useMemo(() => messages.filter(item => item.conversationId === selectedId), [messages, selectedId]);
  const humanQueue = conversations.filter(item => item.status === 'waiting_human');
  const unreadCount = conversations.reduce((total, item) => total + Number(item.unreadCount || 0), 0);
  const pendingRequests = requests.filter(item => item.status === 'received').length;

  useEffect(() => {
    if (!current || !Number(current.unreadCount)) return;
    updateDoc(doc(firestore, 'whatsappConversations', current.id), { unreadCount: 0 }).catch(err => console.error('Não foi possível marcar conversa como lida:', err));
  }, [current]);

  const bridgeRequest = async (path, body) => {
    const baseUrl = String(config.bridgeUrl || '').trim().replace(/\/+$/, '');
    if (!baseUrl) throw new Error('O endereço do serviço de WhatsApp ainda não foi configurado no portal.');
    if (!auth.currentUser) throw new Error('Sua sessão expirou. Entre novamente para continuar.');
    const response = await fetch(`${baseUrl}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível concluir a operação. Tente novamente.');
    return result;
  };

  const sendReply = async () => {
    if (!current || !draft.trim() || busy) return;
    if (current.status === 'waiting_human' && current.assignedTo !== user?.uid) {
      setError('Assuma este atendimento antes de responder.');
      return;
    }
    setBusy(true); setError('');
    try {
      await bridgeRequest('/api/messages/send', { conversationId: current.id, phone: current.phone, text: draft.trim() });
      setDraft('');
    } catch (err) { setError(err.message || 'Não foi possível enviar a mensagem.'); }
    finally { setBusy(false); }
  };

  const claim = async conversation => {
    if (!user?.uid) return;
    setBusy(true); setError('');
    try {
      await runTransaction(firestore, async transaction => {
        const ref = doc(firestore, 'whatsappConversations', conversation.id);
        const snapshot = await transaction.get(ref);
        const data = snapshot.data() || {};
        if (data.status !== 'waiting_human') throw new Error('Este atendimento já saiu da fila. Atualize a lista.');
        if (data.assignedTo && data.assignedTo !== user.uid) throw new Error(`Este atendimento já foi assumido por ${data.assignedToName || 'outra pessoa'}.`);
        transaction.update(ref, {
          assignedTo: user.uid,
          assignedToName: user.displayName || user.email?.split('@')[0] || 'Atendente',
          claimedAt: serverTimestamp(),
        });
      });
      setSelectedId(conversation.id);
      setSection('conversations');
    } catch (err) { setError('Não foi possível assumir o atendimento. Verifique sua permissão.'); console.error(err); }
    finally { setBusy(false); }
  };

  const routeRequest = async request => {
    setBusy(true); setError('');
    try { await bridgeRequest('/api/service-requests/route-ouvidoria', { requestId: request.id }); }
    catch (err) { setError(err.message || 'Não foi possível encaminhar a solicitação.'); }
    finally { setBusy(false); }
  };

  const finishConversation = async () => {
    if (!current || current.assignedTo !== user?.uid || busy) return;
    setBusy(true); setError('');
    try {
      await bridgeRequest('/api/messages/send', {
        conversationId: current.id,
        phone: current.phone,
        text: 'Agradecemos por conversar com nossa equipe. Seu atendimento foi concluído.',
      });
      await updateDoc(doc(firestore, 'whatsappConversations', current.id), {
        status: 'closed', resolvedAt: serverTimestamp(),
        assignedTo: deleteField(), assignedToName: deleteField(), claimedAt: deleteField(), handoffRequestedAt: deleteField(),
      });
    } catch (err) { setError(err.message || 'Não foi possível encerrar o atendimento.'); }
    finally { setBusy(false); }
  };

  if (!canUseAdminApp('whatsapp')) return <PortalBackground><PortalScreenHeader navigation={navigation} title="Acesso indisponível" /><Empty><Muted>Seu perfil não tem permissão para administrar o WhatsApp.</Muted></Empty></PortalBackground>;

  return <PortalBackground>
    <PortalScreenHeader navigation={navigation} eyebrow="Atendimento digital" title="Gestão do WhatsApp" subtitle="Conversas e solicitações recebidas pela Câmara." />
    <Page>
      <Tabs>{[['overview', 'Visão geral'], ['conversations', 'Conversas'], ['requests', 'Solicitações']].map(([id, label]) => <Tab key={id} active={section === id} onPress={() => { setSection(id); setSelectedId(null); setError(''); }}><TabText active={section === id}>{label}{id === 'conversations' && unreadCount ? ` · ${unreadCount}` : ''}{id === 'requests' && pendingRequests ? ` · ${pendingRequests}` : ''}</TabText></Tab>)}</Tabs>
      {!!error && <Notice>{error}</Notice>}
      {loading ? <Card><ActivityIndicator color={theme.portal.primary} /><Muted style={{ textAlign: 'center', marginTop: 10 }}>Carregando dados do WhatsApp…</Muted></Card> : null}
      {!loading && section === 'overview' && <>
        <Card><SectionTitle>Resumo do atendimento</SectionTitle><MetricRow><Metric><Muted>Conversas abertas</Muted><MetricValue>{conversations.filter(item => item.status !== 'closed').length}</MetricValue></Metric><Metric><Muted>Mensagens não lidas</Muted><MetricValue>{unreadCount}</MetricValue></Metric></MetricRow><MetricRow style={{ marginTop: 10 }}><Metric><Muted>Fila humana</Muted><MetricValue>{humanQueue.length}</MetricValue></Metric><Metric><Muted>Solicitações pendentes</Muted><MetricValue>{pendingRequests}</MetricValue></Metric></MetricRow></Card>
        <Card><SectionTitle>Conexão</SectionTitle><Muted>WhatsApp {runtime.status === 'connected' ? 'conectado' : `· ${runtime.status || 'desconectado'}`}</Muted>{!config.bridgeUrl ? <Muted style={{ marginTop: 6 }}>Configure a integração no portal para habilitar respostas e encaminhamentos.</Muted> : null}</Card>
        <Card><SectionTitle>Fila de atendimento humano</SectionTitle>{humanQueue.length ? humanQueue.slice(0, 8).map(item => <Row key={item.id} onPress={() => { setSelectedId(item.id); setSection('conversations'); }}><RowText><Name>{item.name || item.phone || 'Contato'}</Name><Preview numberOfLines={1}>{item.lastMessage || 'Aguardando atendimento humano'}</Preview></RowText><Ionicons name="chevron-forward" size={18} color={theme.portal.muted} /></Row>) : <Muted>Nenhum atendimento aguardando.</Muted>}</Card>
      </>}
      {!loading && section === 'conversations' && <>
        {current ? <Card>
          <Actions style={{ marginTop: 0, marginBottom: 10 }}><Action secondary onPress={() => setSelectedId(null)}><Ionicons name="arrow-back" size={16} color={theme.portal.text} /><ActionText secondary>Conversas</ActionText></Action></Actions>
          <SectionTitle>{current.name || current.phone || 'Conversa'}</SectionTitle>
          <Muted>{current.phone || ''}{current.status === 'waiting_human' ? ' · Aguardando atendente' : ''}</Muted>
          {current.status === 'waiting_human' && !current.assignedTo ? <Actions><Action disabled={busy} onPress={() => claim(current)}><Ionicons name="hand-left-outline" size={16} color="#fff" /><ActionText>Assumir atendimento</ActionText></Action></Actions> : null}
          {current.assignedTo && current.assignedTo !== user?.uid ? <Pill><PillText>Atendimento com {current.assignedToName || 'outro atendente'}</PillText></Pill> : null}
          {current.status === 'waiting_human' && current.assignedTo === user?.uid ? <Actions><Action secondary disabled={busy} onPress={finishConversation}><Ionicons name="checkmark-circle-outline" size={16} color={theme.portal.text} /><ActionText secondary>Encerrar atendimento</ActionText></Action></Actions> : null}
          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingVertical: 12 }} nestedScrollEnabled>{thread.length ? thread.map(item => <Bubble key={item.id} mine={item.direction === 'outbound'}><BubbleText mine={item.direction === 'outbound'}>{item.text || '[Mensagem sem texto]'}</BubbleText><BubbleDate mine={item.direction === 'outbound'}>{dateLabel(item.createdAt)}</BubbleDate></Bubble>) : <Muted style={{ textAlign: 'center', padding: 20 }}>Nenhuma mensagem nesta conversa.</Muted>}</ScrollView>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Composer><Input value={draft} onChangeText={setDraft} placeholder={current.status === 'waiting_human' && current.assignedTo !== user?.uid ? 'Assuma para responder' : 'Digite uma resposta'} placeholderTextColor={theme.portal.subtle} multiline editable={current.status !== 'waiting_human' || current.assignedTo === user?.uid} /><Send disabled={busy || !draft.trim()} onPress={sendReply}>{busy ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={18} color="#fff" />}</Send></Composer></KeyboardAvoidingView>
        </Card> : <Card><SectionTitle>Conversas</SectionTitle>{conversations.length ? conversations.map(item => <Row key={item.id} onPress={() => { setSelectedId(item.id); setError(''); }}><RowText><Name>{item.name || item.phone || 'Contato sem identificação'}</Name><Preview numberOfLines={2}>{item.lastMessage || 'Sem mensagem'}</Preview><Muted>{dateLabel(item.updatedAt)}</Muted>{item.status === 'waiting_human' ? <Pill><PillText>{item.assignedTo ? `Com ${item.assignedToName || 'atendente'}` : 'Aguardando atendente'}</PillText></Pill> : null}</RowText>{item.unreadCount > 0 ? <Badge><BadgeText>{item.unreadCount}</BadgeText></Badge> : <Ionicons name="chevron-forward" size={18} color={theme.portal.muted} />}</Row>) : <Empty><Muted>Nenhuma conversa recebida ainda.</Muted></Empty>}</Card>}
      </>}
      {!loading && section === 'requests' && <Card><SectionTitle>Solicitações recebidas</SectionTitle>{requests.length ? requests.map(item => <RequestRow key={item.id}><Name>{item.moduleName || item.moduleId || 'Solicitação'}</Name><Preview>{item.contactName || item.phone || 'Contato'} · {item.status || 'recebida'} · {dateLabel(item.createdAt)}</Preview><Preview>{item.description || 'Sem descrição'}</Preview>{(item.attachments || []).map(file => <Muted key={file.path || file.name}>{file.name || 'Anexo'}</Muted>)}{item.moduleId === 'ouvidoria' && item.ouvidoriaId ? <Pill><PillText>Registrada na Ouvidoria · {item.ouvidoriaProtocol || item.ouvidoriaId}</PillText></Pill> : null}{item.moduleId === 'ouvidoria' && !item.ouvidoriaId ? <Actions><Action disabled={busy} onPress={() => routeRequest(item)}><Ionicons name="arrow-redo-outline" size={16} color="#fff" /><ActionText>Registrar na Ouvidoria</ActionText></Action></Actions> : null}</RequestRow>) : <Empty><Muted>Ainda não há solicitações de serviço.</Muted></Empty>}</Card>}
      {!loading && !error && !config.enabled && <Muted style={{ textAlign: 'center', marginTop: 4 }}>As respostas automáticas estão desativadas na configuração do portal.</Muted>}
    </Page>
  </PortalBackground>;
}
