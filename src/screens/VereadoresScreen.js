import chamberConfig from '../config';
import { chamberLogo } from '../config/branding';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View, useWindowDimensions } from 'react-native';
import RenderHtml from 'react-native-render-html';
import styled, { useTheme } from 'styled-components/native';

import { collection, getDocs, query, where } from 'firebase/firestore';
import { getDownloadURL, ref as storageRef } from 'firebase/storage';
import { firestore, storage } from '../../services/firebaseConfig';
import { goBackOrHome } from '../components/PortalScaffold';
import { useMobileModules } from '../context/MobileModulesContext';
import { useSystemControl } from '../context/SystemControlContext';
import { fetchExternalIntegration, fetchExternalTargetRecords } from '../utils/externalApiAdapter';

const flavorId = chamberConfig.flavorId;
const genericBiographies = [
  'Parlamentar atuando na representação da população e no acompanhamento das demandas do município.',
  'Vereador com atuação voltada ao diálogo com a comunidade, fiscalização do poder público e defesa de melhorias para o município.',
  'Representante do legislativo municipal, dedicado à construção de políticas públicas e ao atendimento das necessidades dos cidadãos.',
];

const Container = styled.View`
  flex: 1;
  background-color: ${({ theme }) => theme.portal.page};
`;

const Header = styled(LinearGradient).attrs(({ theme }) => ({
  colors: theme.gradients.page,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
}))`
  padding: 54px 20px 18px;
`;

const HeaderRow = styled.View`
  flex-direction: row;
  align-items: center;
`;

const HeaderTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 28px;
  line-height: 34px;
  font-weight: 900;
`;

const HeaderSubtitle = styled.Text`
  color: ${({ theme }) => theme.portal.muted};
  font-size: 14px;
  line-height: 20px;
  font-weight: 700;
  margin-top: 6px;
`;

const HeaderContent = styled.View`
  flex: 1;
  margin-left: 14px;
`;

const BackButton = styled.TouchableOpacity`
  width: 42px;
  height: 42px;
  border-radius: 21px;
  background-color: ${({ theme }) => theme.mode === 'dark' ? 'rgba(16,37,54,0.9)' : 'rgba(255,255,255,0.82)'};
  align-items: center;
  justify-content: center;
`;

const TopScroller = styled.ScrollView`
  padding: 14px 0 12px;
  background-color: transparent;
  max-height: 126px;
`;

const AvatarContainer = styled.TouchableOpacity`
  align-items: center;
  margin: 0 7px;
  width: 76px;
`;

const AvatarRing = styled(LinearGradient).attrs(props => ({
  colors: props.selected ? props.theme.gradients.primary : [props.theme.portal.card, props.theme.portal.pageAlt],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
}))`
  width: 72px;
  height: 72px;
  border-radius: 36px;
  border-width: 2px;
  border-color: ${({ selected, theme }) => selected ? theme.portal.primary : theme.portal.border};
  justify-content: center;
  align-items: center;
  margin-bottom: 6px;
`;

const AvatarPhoto = styled.Image`
  width: 60px;
  height: 60px;
  border-radius: 30px;
  background-color: ${({ theme }) => theme.portal.pageAlt};
`;

const AvatarName = styled.Text`
  font-size: 11px;
  color: ${({ selected, theme }) => selected ? theme.portal.primary : theme.portal.muted};
  text-align: center;
  font-weight: 900;
`;

const DetailsContainer = styled.ScrollView`
  flex: 1;
  padding: 20px;
`;

const GlassCard = styled(BlurView)`
  border-radius: 22px;
  overflow: hidden;
  background-color: ${({ theme }) => theme.mode === 'dark' ? 'rgba(16,37,54,0.9)' : 'rgba(255,255,255,0.78)'};
  border-color: ${({ theme }) => theme.portal.border};
  border-width: 1px;
  padding: 16px;
  margin-bottom: 25px;
  elevation: 3;
`;

const ProfileRow = styled.View`
  flex-direction: row;
  align-items: center;
`;

const ProfileImage = styled.Image`
  width: 104px;
  height: 126px;
  border-radius: 18px;
  background-color: ${({ theme }) => theme.portal.pageAlt};
  margin-right: 15px;
`;

const ProfileInfo = styled.View`
  flex: 1;
  justify-content: center;
`;

const ProfileName = styled.Text`
  font-size: 19px;
  line-height: 24px;
  font-weight: 800;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 10px;
`;

const ProfileDetail = styled.Text`
  font-size: 14px;
  color: ${({ theme }) => theme.portal.muted};
  margin-bottom: 4px;
  font-weight: 700;
`;

const SectionTitle = styled.Text`
  font-size: 18px;
  font-weight: 900;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 15px;
`;

const BiographyText = styled.Text`
  font-size: 15px;
  color: ${({ theme }) => theme.portal.text};
  line-height: 24px;
  text-align: justify;
`;

const getAvatarSource = (source) => {
  if (!source) return chamberLogo;
  if (typeof source === 'string') {
    return { uri: source };
  }
  return source;
};

const resolveAvatarUrl = async (avatarUrl) => {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http') || avatarUrl.startsWith('data:image')) {
    return avatarUrl;
  }

  try {
    const avatarRef = storageRef(storage, avatarUrl);
    const downloadUrl = await getDownloadURL(avatarRef);
    return downloadUrl;
  } catch (error) {
    console.warn('Unable to resolve avatar URL from Storage:', avatarUrl, error);
    return avatarUrl;
  }
};

export default function VereadoresScreen({ navigation }) {
  const theme = useTheme();
  const [vereadores, setVereadores] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cabinetNews, setCabinetNews] = useState([]);
  const [legislativeData, setLegislativeData] = useState(null);
  const { width } = useWindowDimensions();
  const { canUse } = useMobileModules();
  const { settings } = useSystemControl();
  const selectedVereador = vereadores.find(v => v.id === selectedId);

  const tagsStyles = useMemo(() => ({
    p: { fontSize: 15, lineHeight: 24, color: theme.portal.text, textAlign: 'justify', marginBottom: 10 },
    strong: { fontWeight: 'bold', color: theme.portal.text },
    a: { color: theme.portal.primary, textDecorationLine: 'underline' }
  }), [theme.portal.primary, theme.portal.text]);
  const htmlBaseStyle = useMemo(() => ({ color: theme.portal.text }), [theme.portal.text]);
  const biographySource = useMemo(() => ({ html: selectedVereador?.biografia || '' }), [selectedVereador?.biografia]);

  // Função para retornar um texto genérico baseado no ID do vereador
  const getGenericBio = (id) => {
    const hash = (id || '0').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return genericBiographies[hash % genericBiographies.length];
  };

  useEffect(() => {
    let active = true;
    const fetchVereadores = async () => {
      try {
        const legislativeApi = settings?.integrations?.legislativeApi;
        if (legislativeApi?.enabled && legislativeApi.url) {
          const fields = legislativeApi.fields || {};
          const mappings = ['id', 'userId', 'name', 'cargo', 'party', 'photo', 'email', 'summary', 'materias', 'comissoes']
            .map(targetField => ({ targetField, sourceField: fields[targetField] || '', type: 'string' }));
          const result = await fetchExternalIntegration({
            target: 'legislativeApi', url: legislativeApi.url,
            responsePath: legislativeApi.responsePath, mappings,
          });
          const records = result.map((item, index) => ({
            ...item,
            id: item.id || `legislative-${index}`,
            name: item.name || '',
            cargo: item.cargo || 'Vereador(a)',
            partido: item.party || '',
            avatarUrl: item.photo || '',
            resolvedAvatarUrl: item.photo || '',
            biografia: item.summary || '',
            legislativeData: item,
            external: true,
          })).filter(item => item.name);
          if (records.length) {
            if (active) { setVereadores(records); setSelectedId(records[0]?.id || null); }
            return;
          }
        }
        const external = await fetchExternalTargetRecords(settings.externalApis, 'vereadores');
        if (external?.length) {
          const records = external.map((item, index) => ({
            ...item, id: item.id || `external-${index}`,
            name: item.name || item.nome || item.nomeParlamentar || '',
            cargo: item.cargo || item.nomeParlamentar || item.tipo || 'Vereador(a)',
            avatarUrl: item.avatarUrl || item.foto || item.photo || '',
            resolvedAvatarUrl: item.avatarUrl || item.foto || item.photo || '',
          })).filter(item => item.name);
          if (active) { setVereadores(records); setSelectedId(records[0]?.id || null); }
          return;
        }
        console.log('📱 Buscando vereadores do Firestore...');
        const vereadoresRef = collection(firestore, 'vereadores');

        // Busca todos os vereadores da collection
        const querySnapshot = await getDocs(vereadoresRef);
        console.log('📊 Total de documentos encontrados:', querySnapshot.size);

        if (!querySnapshot.empty) {
          const data = await Promise.all(querySnapshot.docs.map(async (doc) => {
            const docData = doc.data();
            const resolvedAvatarUrl = await resolveAvatarUrl(docData.avatarUrl || docData.avatarBase64);
            return {
              id: doc.id,
              ...docData,
              resolvedAvatarUrl,
            };
          }));

          const sortedData = data
            .filter((item) => item.flavorId === flavorId || !item.flavorId)
            .sort((a, b) => (a.name || '').localeCompare(b.name || '')); // Ordenação local

          if (active) { setVereadores(sortedData); setSelectedId(sortedData[0]?.id); }
        } else {
          throw new Error('No database data');
        }

      } catch (error) {
        if (error.message?.includes('requires an index')) {
          console.error("⚠️ Faltando índice no Firestore para Vereadores. Verifique o link no console do terminal.");
        } else {
          console.warn('Error fetching vereadores (fallback):', error);
          console.warn('💡 Dica: Verifique se há documentos na collection "vereadores" ou se o campo "flavorId" existe.');
        }

        const fallback = [
          { id: '1', name: 'FELIPE DE SOUSA RODRIGUES', cargo: 'PRESIDENTE', dataNascimento: '1994-10-20', partido: 'REPUBLICANOS', avatarBase64: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200', biografia: '' },
          { id: '2', name: 'DR. CLEBER', cargo: 'VEREADOR', dataNascimento: '1980-01-01', partido: 'PT', avatarBase64: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200', biografia: '' }
        ];

        if (active) { setVereadores(fallback); setSelectedId(fallback[0].id); }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchVereadores();
    return () => { active = false; };
  }, [settings.externalApis, settings?.integrations?.legislativeApi]);

  useEffect(() => {
    if (!selectedVereador?.id) return undefined;
    let active = true;
    Promise.all([
      getDocs(query(collection(firestore, 'noticias'), where('vereadorId', '==', selectedVereador.id))),
      getDocs(query(collection(firestore, 'noticias'), where('gabineteId', '==', selectedVereador.id))),
    ]).then(([personalSnapshot, cabinetSnapshot]) => {
        if (!active) return;
        const records = new Map();
        [...personalSnapshot.docs, ...cabinetSnapshot.docs].forEach(item => records.set(item.id, { id: item.id, ...item.data() }));
        setCabinetNews([...records.values()].filter(item => ['Publicado', 'publicado', 'published'].includes(item.status) || item.publicada === true));
      }).catch(() => { if (active) setCabinetNews([]); });
    return () => { active = false; };
  }, [selectedVereador?.id]);

  useEffect(() => {
    const api = settings?.integrations?.legislativeApi;
    if (!selectedVereador?.id || !canUse('legislativo') || !api?.enabled || !api.url) {
      setLegislativeData(null);
      return undefined;
    }
    let active = true;
    if (selectedVereador.external && selectedVereador.legislativeData) {
      setLegislativeData(selectedVereador.legislativeData);
      return undefined;
    }
    const fields = api.fields || {};
    const mappings = ['id', 'summary', 'materias', 'comissoes']
      .map(targetField => ({ targetField, sourceField: fields[targetField] || '', type: 'string' }));
    fetchExternalIntegration({ target: 'legislativeApi', url: api.url,
      responsePath: api.responsePath, mappings })
      .then(rows => {
        const current = rows.find(row => String(row.id || '') === String(selectedVereador.id));
        if (active) setLegislativeData(current || null);
      })
      .catch(failure => { console.warn('Falha ao carregar dados legislativos públicos:', failure.message); if (active) setLegislativeData(null); });
    return () => { active = false; };
  }, [canUse, selectedVereador, settings?.integrations?.legislativeApi]);

  return (
    <Container>
      <Header>
        <HeaderRow>
          <BackButton onPress={() => goBackOrHome(navigation)} activeOpacity={0.75}>
            <MaterialCommunityIcons name="arrow-left" size={23} color={theme.portal.primary} />
          </BackButton>
          <HeaderContent>
            <HeaderTitle>Vereadores</HeaderTitle>
            <HeaderSubtitle>Conheça os parlamentares da {settings?.tenant?.name || chamberConfig.institutionName}.</HeaderSubtitle>
          </HeaderContent>
        </HeaderRow>
      </Header>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={theme.portal.primary} />
        </View>
      ) : (
        <>
          {/* Top Scroller for Avatars */}
          <TopScroller horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 13 }}>
            {vereadores.map((v) => (
              <AvatarContainer key={v.id} onPress={() => setSelectedId(v.id)}>
                <AvatarRing selected={selectedId === v.id}>
                  <AvatarPhoto source={getAvatarSource(v.resolvedAvatarUrl || v.avatarUrl || v.avatarBase64)} />
                </AvatarRing>
                <AvatarName selected={selectedId === v.id} numberOfLines={2}>
                  {v.name ? v.name.split(' ')[0] : 'Vereador'}
                </AvatarName>
              </AvatarContainer>
            ))}
          </TopScroller>

          {/* Content Area */}
          {selectedVereador && (
            <DetailsContainer showsVerticalScrollIndicator={false}>
              <GlassCard intensity={80} tint={theme.mode === 'dark' ? 'dark' : 'light'}>
                <ProfileRow>
                  <ProfileImage source={getAvatarSource(selectedVereador.resolvedAvatarUrl || selectedVereador.avatarUrl || selectedVereador.avatarBase64)} />
                  <ProfileInfo>
                    <ProfileName>{selectedVereador.name}</ProfileName>
                    <ProfileDetail>{selectedVereador.cargo || 'Vereador'}</ProfileDetail>
                    <ProfileDetail>Partido: {selectedVereador.partido || 'N/A'}</ProfileDetail>
                    <ProfileDetail>Nascimento: {selectedVereador.dataNascimento ? selectedVereador.dataNascimento.split('-').reverse().join('/') : 'N/A'}</ProfileDetail>
                  </ProfileInfo>
                </ProfileRow>
              </GlassCard>

              <SectionTitle>Biografia</SectionTitle>
              {selectedVereador.biografia && selectedVereador.biografia.trim() !== "" ? (
                <RenderHtml
                  contentWidth={width - 40}
                  source={biographySource}
                  tagsStyles={tagsStyles}
                  baseStyle={htmlBaseStyle}
                />
              ) : (
                <BiographyText>{getGenericBio(selectedVereador.id)}</BiographyText>
              )}

              {canUse('agendaVereadores') ? <>
                <SectionTitle>Notícias do gabinete</SectionTitle>
                {cabinetNews.length ? cabinetNews.map(item => <View key={item.id} style={{ marginBottom: 10 }}><ProfileDetail>{item.titulo || item.title || 'Publicação do gabinete'}</ProfileDetail><ModuleNewsText>{item.subtitulo || item.resumo || item.summary || 'Leia a publicação no aplicativo.'}</ModuleNewsText></View>) : <ModuleNewsText>Nenhuma notícia publicada por este gabinete.</ModuleNewsText>}
              </> : null}

              {canUse('legislativo') && legislativeData ? <>
                <SectionTitle>Atuação legislativa</SectionTitle>
                <ModuleNewsText>{legislativeData.summary || legislativeData.resumo || 'Dados legislativos disponíveis pela API configurada.'}</ModuleNewsText>
                {legislativeData.materias ? <ModuleNewsText style={{ marginTop: 8 }}>Matérias: {legislativeData.materias}</ModuleNewsText> : null}
                {legislativeData.comissoes ? <ModuleNewsText style={{ marginTop: 8 }}>Comissões: {legislativeData.comissoes}</ModuleNewsText> : null}
              </> : null}

              <View style={{ height: 100 }} />
            </DetailsContainer>
          )}
        </>
      )}
    </Container>
  );
}

const ModuleNewsText = styled.Text`
  color: ${({ theme }) => theme.portal.muted};
  font-size: 14px;
  line-height: 21px;
`;
