import DateTimePicker from '@react-native-community/datetimepicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Platform, Switch, TextInput, TouchableOpacity, View } from 'react-native';
import styled, { useTheme } from 'styled-components/native';

import chamberConfig from '../config';
import { PortalBackground, PortalCard, PortalScreenHeader } from '../components/PortalScaffold';
import { AuthContext } from '../context/AuthContext';
import { useMobileModules } from '../context/MobileModulesContext';
import { firestore } from '../../services/firebaseConfig';
import { uploadFileToStorage } from '../../services/storageService';
import { isSystemRootEmail } from '../config/mobileModules';

const Content = styled.ScrollView`flex: 1;`;
const Inner = styled.View`padding: 16px 18px 36px;`;
const Intro = styled.Text`margin: 0 0 14px; font-size: 14px; line-height: 21px; color: ${({ theme }) => theme.portal.muted};`;
const PrimaryButton = styled.TouchableOpacity`min-height: 48px; flex-direction: row; justify-content: center; align-items: center; gap: 8px; padding: 12px 16px; border-radius: 10px; background-color: ${({ theme }) => theme.portal.primary};`;
const PrimaryButtonText = styled.Text`font-size: 14px; font-weight: 900; color: #fff;`;
const PopupEditor = styled(PortalCard)`padding: 16px; margin-top: 12px;`;
const EditorHeader = styled.View`flex-direction: row; align-items: center; gap: 10px;`;
const HeaderCopy = styled.View`flex: 1;`;
const EditorTitle = styled.Text`font-size: 15px; font-weight: 900; color: ${({ theme }) => theme.portal.text};`;
const EditorMeta = styled.Text`margin-top: 4px; font-size: 12px; color: ${({ theme }) => theme.portal.muted};`;
const IconButton = styled.TouchableOpacity`width: 38px; height: 38px; align-items: center; justify-content: center; border-radius: 10px; background-color: ${({ theme }) => theme.portal.pageAlt};`;
const Label = styled.Text`margin-top: 14px; font-size: 12px; font-weight: 800; color: ${({ theme }) => theme.portal.text};`;
const Field = styled(TextInput)`min-height: ${({ multiline }) => multiline ? '100px' : '44px'}; margin-top: 7px; padding: 10px 12px; border-radius: 9px; border-width: 1px; border-color: ${({ theme }) => theme.portal.border}; background-color: ${({ theme }) => theme.portal.pageAlt}; color: ${({ theme }) => theme.portal.text}; font-size: 14px; text-align-vertical: top;`;
const Chips = styled.View`flex-direction: row; flex-wrap: wrap; gap: 8px; margin-top: 8px;`;
const Chip = styled.TouchableOpacity`min-height: 38px; justify-content: center; padding: 8px 11px; border-radius: 9px; border-width: 1px; border-color: ${({ selected, theme }) => selected ? theme.portal.primary : theme.portal.border}; background-color: ${({ selected, theme }) => selected ? theme.portal.primary : theme.portal.pageAlt};`;
const ChipText = styled.Text`font-size: 12px; font-weight: 800; color: ${({ selected, theme }) => selected ? '#fff' : theme.portal.text};`;
const Row = styled.View`flex-direction: row; align-items: center; gap: 10px; margin-top: 14px;`;
const RowText = styled.Text`flex: 1; font-size: 13px; font-weight: 800; color: ${({ theme }) => theme.portal.text};`;
const DateButton = styled.TouchableOpacity`min-height: 44px; justify-content: center; margin-top: 7px; padding: 10px 12px; border-radius: 9px; border-width: 1px; border-color: ${({ theme }) => theme.portal.border}; background-color: ${({ theme }) => theme.portal.pageAlt};`;
const DateText = styled.Text`font-size: 13px; color: ${({ theme }) => theme.portal.text};`;
const UploadButton = styled.TouchableOpacity`min-height: 44px; flex-direction: row; align-items: center; justify-content: center; gap: 8px; margin-top: 10px; padding: 10px; border-radius: 9px; border-width: 1px; border-color: ${({ theme }) => theme.portal.primary};`;
const UploadText = styled.Text`font-size: 13px; font-weight: 800; color: ${({ theme }) => theme.portal.primary};`;
const Preview = styled(Image)`width: 100%; height: 170px; margin-top: 10px; border-radius: 9px; background-color: ${({ theme }) => theme.portal.pageAlt};`;
const Feedback = styled.Text`margin-top: 12px; font-size: 13px; line-height: 19px; color: ${({ error, theme }) => error ? theme.portal.danger : theme.portal.success};`;
const Empty = styled(PortalCard)`align-items: center; padding: 22px; margin-top: 14px;`;
const EmptyText = styled.Text`margin-top: 8px; text-align: center; font-size: 13px; line-height: 20px; color: ${({ theme }) => theme.portal.muted};`;
const PickerActions = styled.View`flex-direction: row; justify-content: flex-end; gap: 10px; padding: 12px 16px 18px;`;
const PickerButton = styled.TouchableOpacity`min-height: 42px; justify-content: center; padding: 10px 14px; border-radius: 9px; background-color: ${({ primary, theme }) => primary ? theme.portal.primary : theme.portal.pageAlt};`;
const PickerButtonText = styled.Text`font-size: 13px; font-weight: 800; color: ${({ primary, theme }) => primary ? '#fff' : theme.portal.text};`;

const FREQUENCIES = [
  { id: 'once', label: 'Uma vez' },
  { id: 'always', label: 'Sempre ao acessar' },
  { id: 'first_access', label: 'Primeiro acesso' },
];
const TARGETS = [
  ['all', 'Todas as páginas'], ['balcao', 'Balcão do Cidadão'], ['ouvidoria', 'Ouvidoria'],
  ['mensagens', 'Mensagens'],
  ['procuradoria', 'Procuradoria da Mulher'], ['tvCamara', 'TV Câmara'], ['radioWeb', 'Rádio Câmara'],
  ['noticias', 'Notícias'], ['esic', 'e-SIC'], ['procon', 'PROCON'],
  ['microempreendedor', 'Microempreendedor'], ['vereadores', 'Vereadores'], ['piel', 'PIEL'],
  ['escolaParlamento', 'Escola do Parlamento'], ['agendaVereadores', 'Gabinete Vereador'],
  ['juridico', 'Atendimento Jurídico'], ['protocolo', 'Protocolo e Processos'], ['avaliacoes', 'Avaliações'],
];

const blankPopup = () => ({ id: `popup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: 'Novo aviso', eyebrow: '', message: '', imageUrl: '', imageAlt: '', buttonLabel: '', buttonUrl: '', dismissLabel: 'Entendi', active: true, frequency: 'once', targetModuleId: 'all', startAt: '', endAt: '' });
const toDate = value => {
  if (value?.toDate) return value.toDate();
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};
const showDate = value => toDate(value)?.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) || 'Não definido';

export default function AdminPopupsScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const { role, settings, userEmail } = useMobileModules();
  const theme = useTheme();
  const authorized = ['Admin', 'Administrador'].includes(role) || isSystemRootEmail(settings, userEmail || user?.email);
  const [popups, setPopups] = useState([]);
  const [expandedId, setExpandedId] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [datePicker, setDatePicker] = useState(null);
  const currentPopups = useMemo(() => settings.popups || [], [settings.popups]);

  useEffect(() => setPopups(currentPopups.map(item => ({ ...item }))), [currentPopups]);

  const patchPopup = (id, change) => {
    setFeedback(null);
    setPopups(current => current.map(item => item.id === id ? { ...item, ...change } : item));
  };
  const addPopup = () => {
    const item = blankPopup();
    setPopups(current => [item, ...current]);
    setExpandedId(item.id);
    setFeedback(null);
  };
  const removePopup = id => Alert.alert('Excluir pop-up?', 'Esta alteração será publicada quando você salvar as configurações.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Excluir', style: 'destructive', onPress: () => setPopups(current => current.filter(item => item.id !== id)) },
  ]);
  const pickImage = async item => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.85 });
    if (result.canceled) return;
    const asset = result.assets?.[0];
    if (!asset?.uri) return;
    setUploadingId(item.id);
    setFeedback(null);
    try {
      const slug = settings.tenant?.slug || chamberConfig.flavorId || 'camara';
      const imageUrl = await uploadFileToStorage(asset.uri, `system-control/${slug}/popups`, { contentType: asset.mimeType || 'image/jpeg' });
      patchPopup(item.id, { imageUrl });
    } catch (error) {
      setFeedback({ error: true, text: error.message || 'Não foi possível enviar a imagem.' });
    } finally {
      setUploadingId('');
    }
  };
  const save = async () => {
    const incomplete = popups.find(item => item.active !== false && !String(item.title || '').trim());
    if (incomplete) {
      setFeedback({ error: true, text: 'Informe um título para cada pop-up publicado.' });
      setExpandedId(incomplete.id);
      return;
    }
    const invalid = popups.find(item => item.active !== false && item.startAt && item.endAt && toDate(item.endAt) < toDate(item.startAt));
    if (invalid) {
      setFeedback({ error: true, text: `A data final do pop-up “${invalid.title || 'Aviso'}” deve ser posterior à data inicial.` });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(doc(firestore, 'system-control', 'portal'), {
        popups,
        updatedAt: serverTimestamp(),
        updatedBy: user?.email || '',
      }, { merge: true });
      setFeedback({ error: false, text: 'Pop-ups salvos e sincronizados com o portal.' });
    } catch (error) {
      console.error('Falha ao salvar pop-ups institucionais:', error);
      setFeedback({ error: true, text: 'Não foi possível salvar. Verifique sua conexão e tente novamente.' });
    } finally {
      setSaving(false);
    }
  };
  const openPicker = (item, field) => setDatePicker({ id: item.id, field, value: toDate(item[field]) || new Date() });
  const setPickedDate = (event, value) => {
    if (event.type === 'dismissed') {
      if (Platform.OS === 'android') setDatePicker(null);
      return;
    }
    if (!value || !datePicker) return;
    patchPopup(datePicker.id, { [datePicker.field]: value.toISOString() });
    if (Platform.OS === 'android') setDatePicker(null);
    else setDatePicker(current => ({ ...current, value }));
  };

  if (!authorized) return <PortalBackground><PortalScreenHeader navigation={navigation} title="Acesso indisponível" /><EmptyText>Somente administradores podem gerenciar os pop-ups institucionais.</EmptyText></PortalBackground>;

  return <PortalBackground>
    <PortalScreenHeader navigation={navigation} eyebrow="Área administrativa" title="Pop-ups do aplicativo" subtitle="Gerencie os avisos exibidos aos cidadãos e no portal." />
    <Content keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Inner>
        <Intro>Os pop-ups compartilham a configuração do Controle do Sistema. Alterações salvas aqui também serão publicadas no portal.</Intro>
        <PrimaryButton onPress={addPopup} accessibilityRole="button"><MaterialCommunityIcons name="plus" size={20} color="#fff" /><PrimaryButtonText>Criar pop-up</PrimaryButtonText></PrimaryButton>
        {!popups.length ? <Empty><MaterialCommunityIcons name="message-badge-outline" size={30} color={settings.design?.primaryColor || '#025AA1'} /><EmptyText>Nenhum pop-up configurado.</EmptyText></Empty> : null}
        {popups.map((item, index) => {
          const expanded = expandedId === item.id;
          const targetName = TARGETS.find(([id]) => id === (item.targetModuleId || 'all'))?.[1] || 'Todas as páginas';
          const frequencyName = FREQUENCIES.find(option => option.id === (item.frequency || 'once'))?.label || 'Uma vez';
          return <PopupEditor key={item.id}>
            <EditorHeader>
              <HeaderCopy>
                <EditorTitle>{item.title || `Pop-up ${index + 1}`}</EditorTitle>
                <EditorMeta>{item.active === false ? 'Rascunho' : 'Publicado'} · {targetName} · {frequencyName}</EditorMeta>
              </HeaderCopy>
              <IconButton onPress={() => setExpandedId(expanded ? '' : item.id)} accessibilityRole="button" accessibilityLabel={expanded ? 'Recolher edição' : 'Editar pop-up'}><MaterialCommunityIcons name={expanded ? 'chevron-up' : 'pencil-outline'} size={20} color={settings.design?.primaryColor || '#025AA1'} /></IconButton>
              <IconButton onPress={() => removePopup(item.id)} accessibilityRole="button" accessibilityLabel="Excluir pop-up"><MaterialCommunityIcons name="delete-outline" size={20} color="#dc2626" /></IconButton>
            </EditorHeader>
            {expanded ? <>
              <Label>Título</Label><Field value={item.title || ''} onChangeText={value => patchPopup(item.id, { title: value })} placeholder="Ex.: Aviso importante" maxLength={120} />
              <Label>Identificação superior (opcional)</Label><Field value={item.eyebrow || ''} onChangeText={value => patchPopup(item.id, { eyebrow: value })} placeholder="Ex.: COMUNICADO" maxLength={60} />
              <Label>Mensagem</Label><Field multiline value={item.message || ''} onChangeText={value => patchPopup(item.id, { message: value })} placeholder="Escreva o conteúdo do aviso" />
              <Label>Página ou módulo de exibição</Label>
              <Chips>{TARGETS.map(([id, label]) => <Chip key={id} selected={(item.targetModuleId || 'all') === id} onPress={() => patchPopup(item.id, { targetModuleId: id })}><ChipText selected={(item.targetModuleId || 'all') === id}>{label}</ChipText></Chip>)}</Chips>
              <Label>Frequência de exibição</Label>
              <Chips>{FREQUENCIES.map(option => <Chip key={option.id} selected={(item.frequency || 'once') === option.id} onPress={() => patchPopup(item.id, { frequency: option.id })}><ChipText selected={(item.frequency || 'once') === option.id}>{option.label}</ChipText></Chip>)}</Chips>
              <Label>Início da publicação</Label><DateButton onPress={() => openPicker(item, 'startAt')}><DateText>{showDate(item.startAt)}</DateText></DateButton>
              <Label>Fim da publicação</Label><DateButton onPress={() => openPicker(item, 'endAt')}><DateText>{showDate(item.endAt)}</DateText></DateButton>
              {(item.startAt || item.endAt) ? <TouchableOpacity onPress={() => patchPopup(item.id, { startAt: '', endAt: '' })}><UploadText style={{ marginTop: 8 }}>Remover período definido</UploadText></TouchableOpacity> : null}
              <Label>Imagem do pop-up</Label>
              <UploadButton onPress={() => pickImage(item)} disabled={Boolean(uploadingId)}><MaterialCommunityIcons name="image-plus-outline" size={18} color={settings.design?.primaryColor || '#025AA1'} /><UploadText>{uploadingId === item.id ? 'Enviando imagem...' : item.imageUrl ? 'Substituir imagem' : 'Adicionar imagem'}</UploadText></UploadButton>
              {item.imageUrl ? <><Preview source={{ uri: item.imageUrl }} contentFit="cover" accessibilityLabel={item.imageAlt || item.title || 'Prévia do pop-up'} /><TouchableOpacity onPress={() => patchPopup(item.id, { imageUrl: '', imageAlt: '' })}><UploadText style={{ marginTop: 8, color: '#dc2626' }}>Remover imagem</UploadText></TouchableOpacity><Label>Descrição acessível da imagem</Label><Field value={item.imageAlt || ''} onChangeText={value => patchPopup(item.id, { imageAlt: value })} placeholder="Descreva a imagem" maxLength={160} /></> : null}
              <Label>Texto do botão (opcional)</Label><Field value={item.buttonLabel || ''} onChangeText={value => patchPopup(item.id, { buttonLabel: value })} placeholder="Saiba mais" maxLength={50} />
              <Label>Destino do botão (rota ou URL)</Label><Field value={item.buttonUrl || ''} onChangeText={value => patchPopup(item.id, { buttonUrl: value })} placeholder="/balcao ou https://..." autoCapitalize="none" keyboardType="url" />
              <Label>Texto para fechar</Label><Field value={item.dismissLabel || ''} onChangeText={value => patchPopup(item.id, { dismissLabel: value })} placeholder="Entendi" maxLength={40} />
              <Row><RowText>Publicar este pop-up</RowText><Switch value={item.active !== false} onValueChange={value => patchPopup(item.id, { active: value })} trackColor={{ true: settings.design?.primaryColor || '#025AA1' }} /></Row>
            </> : null}
          </PopupEditor>;
        })}
        {feedback ? <Feedback error={feedback.error}>{feedback.text}</Feedback> : null}
        <PrimaryButton onPress={save} disabled={saving || Boolean(uploadingId)} style={{ marginTop: 16, opacity: saving || uploadingId ? 0.65 : 1 }} accessibilityRole="button"><PrimaryButtonText>{saving ? 'Salvando...' : 'Salvar pop-ups'}</PrimaryButtonText></PrimaryButton>
      </Inner>
    </Content>
    <Modal visible={Boolean(datePicker)} transparent animationType="slide" onRequestClose={() => setDatePicker(null)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(5, 18, 33, 0.55)' }}>
        <View style={{ backgroundColor: theme.portal.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingTop: 14 }}>
          <DateTimePicker value={datePicker?.value || new Date()} mode="datetime" display={Platform.OS === 'ios' ? 'spinner' : 'default'} textColor={theme.portal.text} onChange={setPickedDate} />
          <PickerActions><PickerButton onPress={() => setDatePicker(null)}><PickerButtonText>Cancelar</PickerButtonText></PickerButton><PickerButton primary onPress={() => setDatePicker(null)}><PickerButtonText primary>Concluir</PickerButtonText></PickerButton></PickerActions>
        </View>
      </View>
    </Modal>
  </PortalBackground>;
}

