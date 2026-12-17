import chamberConfig from '../config';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, PanResponder, View } from 'react-native';
import styled from 'styled-components/native';
import { firestore } from '../../services/firebaseConfig';
import {
  PortalBackground,
  PortalCard,
} from '../components/PortalScaffold';
import { AuthContext } from '../context/AuthContext';
import { useThemePreference } from '../context/ThemePreferenceContext';
import { portalTheme } from '../styles/portalTheme';
import { getProfileCompletion, getProfileLevel } from '../utils/profileLevel';

const flavorId = chamberConfig.flavorId;

const Container = styled(PortalBackground)`
  flex: 1;
`;

const Content = styled.ScrollView.attrs({
  contentInsetAdjustmentBehavior: 'automatic',
  showsVerticalScrollIndicator: false,
})`
  flex: 1;
`;

const ProfileCard = styled(PortalCard)`
  margin: 18px 18px 14px;
  position: relative;
  padding: 0;
  overflow: hidden;
`;

const FlipButton = styled.TouchableOpacity`
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 19px;
  align-items: center;
  justify-content: center;
  background-color: rgba(7, 34, 54, 0.48);
  border-width: 1px;
  border-color: rgba(255,255,255,0.28);
`;

const FlipFace = styled(Animated.View)`
  position: relative;
`;

const IdentityGradient = styled(LinearGradient).attrs(({ theme }) => ({
  colors: theme.mode === 'dark' ? ['#0876bd', '#062b46'] : ['#0876bd', '#03416f', '#06283e'],
  start: { x: 0, y: 0 }, end: { x: 1, y: 1 },
}))`
  padding: 20px 20px 14px;
`;
const IdentityTop = styled.View`flex-direction: row; align-items: center; justify-content: space-between;`;
const IdentityBody = styled.View`flex-direction: row; align-items: flex-end; justify-content: space-between; margin-top: 24px;`;
const IdentityDetails = styled.View`flex: 1; padding-right: 10px;`;
const IdentityLabel = styled.Text`color: rgba(255,255,255,0.66); font-size: 10px; font-weight: 800; letter-spacing: 1px; margin-top: 12px;`;
const IdentityValue = styled.Text`color: #ffffff; font-size: 13px; font-weight: 700; margin-top: 3px;`;

const AvatarButton = styled.TouchableOpacity`
  margin-left: 8px;
`;

const AvatarBox = styled.View`
  width: 96px;
  height: 112px;
  border-radius: 14px;
  border-width: 2px;
  border-color: rgba(255,255,255,0.72);
  background-color: rgba(255,255,255,0.16);
  justify-content: center;
  align-items: center;
  overflow: hidden;
`;

const AvatarImage = styled.Image`
  width: 92px;
  height: 108px;
  border-radius: 12px;
`;

const AvatarPlaceholder = styled.View`
  width: 92px;
  height: 108px;
  border-radius: 12px;
  background-color: rgba(255,255,255,0.14);
  align-items: center;
  justify-content: center;
`;

const EditIconCircle = styled.View`
  position: absolute;
  bottom: -6px;
  right: -6px;
  width: 28px;
  height: 28px;
  border-radius: 14px;
  background-color: ${({ theme }) => theme.portal.secondary};
  justify-content: center;
  align-items: center;
  border-width: 2px;
  border-color: #ffffff;
`;

const ProfileName = styled.Text`
  font-size: 20px;
  font-weight: 900;
  color: #ffffff;
`;

const ProfileEmail = styled.Text`
  margin-top: 4px;
  color: rgba(255,255,255,0.78);
  font-size: 13px;
  font-weight: 700;
`;

const RolePill = styled.View`
  margin-top: 5px;
  padding: 7px 12px;
  border-radius: 999px;
  background-color: rgba(255,255,255,0.16);
`;

const RoleText = styled.Text`
  color: #ffffff;
  font-size: 12px;
  font-weight: 900;
`;

const LevelPanel = styled.View`
  flex: 1;
  width: 100%;
  margin-right: 10px;
`;

const BackHeader = styled.View`
  flex-direction: row;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 14px;
`;

const LevelSummary = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
`;

const LevelBadge = styled.View`
  flex-direction: row;
  align-items: center;
  padding: 5px 9px;
  border-radius: 999px;
  background-color: rgba(255,255,255,0.14);
  border-width: 1px;
  border-color: ${({ color }) => color};
`;

const LevelText = styled.Text`
  color: #ffffff;
  font-size: 11px;
  font-weight: 900;
  margin-left: 5px;
`;

const CompletionText = styled.Text`
  color: rgba(255,255,255,0.82);
  font-size: 11px;
  font-weight: 800;
  margin-left: 12px;
`;

const CompletionTrack = styled.View`
  height: 5px;
  margin-top: 7px;
  overflow: hidden;
  border-radius: 999px;
  background-color: rgba(255,255,255,0.2);
`;

const CompletionFill = styled.View`
  width: ${({ completion }) => `${completion}%`};
  height: 100%;
  border-radius: 999px;
  background-color: ${({ color }) => color};
`;

const StatsRow = styled.View`
  flex-direction: row;
  width: 100%;
  margin-top: 16px;
  gap: 6px;
`;

const BackFace = styled(Animated.View)`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  min-height: 100%;
  backface-visibility: hidden;
`;

const BackGradient = styled(LinearGradient).attrs(({ theme }) => ({
  colors: theme.mode === 'dark' ? ['#0876bd', '#062b46'] : ['#0876bd', '#03416f', '#06283e'],
  start: { x: 0, y: 0 }, end: { x: 1, y: 1 },
}))`
  min-height: 100%;
  padding: 20px;
  border-radius: 16px;
`;

const BackGrid = styled.View`
  flex-direction: row;
  flex-wrap: wrap;
`;

const BackField = styled.View`
  width: ${({ wide }) => wide ? '100%' : '50%'};
  padding: 8px 0;
  border-bottom-width: 1px;
  border-bottom-color: rgba(255,255,255,0.18);
`;

const BackLabel = styled.Text`
  color: rgba(255,255,255,0.66);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.6px;
  text-transform: uppercase;
`;

const BackValue = styled.Text`
  margin-top: 3px;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
`;

const StatBox = styled.TouchableOpacity`
  flex: 1;
  align-items: center;
  padding: 8px 3px;
  border-radius: 11px;
  background-color: rgba(255,255,255,0.14);
  border-width: 1px;
  border-color: rgba(255,255,255,0.18);
`;

const StatNumber = styled.Text`
  color: #ffffff;
  font-size: 16px;
  font-weight: 900;
`;

const StatLabel = styled.Text`
  color: rgba(255,255,255,0.82);
  font-size: 9px;
  font-weight: 800;
  margin-top: 3px;
  text-align: center;
`;

const Section = styled.View`
  padding: 0 18px;
`;

const SectionHeader = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
`;

const SectionTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 18px;
  font-weight: 900;
  margin: 12px 0;
`;

const SectionLink = styled.TouchableOpacity`
  min-height: 40px;
  padding: 0 2px 0 12px;
  flex-direction: row;
  align-items: center;
`;

const SectionLinkText = styled.Text`
  color: ${({ theme }) => theme.portal.primary};
  font-size: 13px;
  font-weight: 900;
`;

const TimelineCard = styled.TouchableOpacity`
  flex-direction: row;
  align-items: center;
  background-color: ${({ theme }) => theme.portal.card};
  border-radius: 14px;
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
  padding: 13px;
  margin-bottom: 10px;
`;

const TimelineIcon = styled.View`
  width: 44px;
  height: 44px;
  border-radius: 22px;
  align-items: center;
  justify-content: center;
  background-color: ${props => props.bg || 'rgba(2, 90, 161, 0.1)'};
  margin-right: 12px;
`;

const TimelineInfo = styled.View`
  flex: 1;
`;

const TimelineTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 14px;
  line-height: 18px;
  font-weight: 900;
`;

const TimelineMeta = styled.Text`
  color: ${({ theme }) => theme.portal.muted};
  font-size: 12px;
  font-weight: 700;
  margin-top: 4px;
`;

const StatusPill = styled.View`
  padding: 5px 8px;
  border-radius: 999px;
  background-color: ${props => props.bg || 'rgba(2, 90, 161, 0.1)'};
`;

const StatusText = styled.Text`
  color: ${props => props.color || portalTheme.primary};
  font-size: 10px;
  font-weight: 900;
`;

const ProfileActions = styled.View`
  width: 100%;
`;

const SettingsCard = styled(PortalCard)`
  padding: 8px 14px 16px;
`;

const ProfileAction = styled.TouchableOpacity`
  min-height: 52px;
  border-radius: 14px;
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
  background-color: ${({ theme }) => theme.portal.card};
  flex-direction: row;
  align-items: center;
  padding: 0 13px;
  margin-top: 8px;
`;

const ProfileActionIcon = styled.View`
  width: 36px;
  height: 36px;
  border-radius: 18px;
  align-items: center;
  justify-content: center;
  background-color: ${props => props.bg || 'rgba(2, 90, 161, 0.1)'};
  margin-right: 10px;
`;

const ProfileActionTextGroup = styled.View`
  flex: 1;
`;

const ProfileActionTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 14px;
  font-weight: 900;
`;

const ProfileActionSubtitle = styled.Text`
  color: ${({ theme }) => theme.portal.muted};
  font-size: 12px;
  font-weight: 700;
  margin-top: 2px;
`;

const ThemeSettings = styled.View`
  margin-top: 14px;
  padding-top: 16px;
  border-top-width: 1px;
  border-top-color: ${({ theme }) => theme.portal.border};
`;

const ThemeSettingsTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 14px;
  font-weight: 900;
`;

const ThemeSettingsSubtitle = styled.Text`
  margin-top: 3px;
  color: ${({ theme }) => theme.portal.muted};
  font-size: 12px;
  font-weight: 700;
`;

const ThemeOptions = styled.View`
  flex-direction: row;
  gap: 7px;
  margin-top: 12px;
  padding: 4px;
  border-radius: 14px;
  background-color: ${({ theme }) => theme.portal.pageAlt};
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
`;

const ThemeOption = styled.TouchableOpacity`
  flex: 1;
  min-height: 54px;
  border-radius: 10px;
  align-items: center;
  justify-content: center;
  background-color: ${({ selected, theme }) => selected ? theme.portal.card : 'transparent'};
  border-width: ${({ selected }) => selected ? '1px' : '0px'};
  border-color: ${({ theme }) => theme.portal.border};
`;

const ThemeOptionText = styled.Text`
  margin-top: 4px;
  color: ${({ selected, theme }) => selected ? theme.portal.primary : theme.portal.muted};
  font-size: 11px;
  font-weight: 900;
`;

const THEME_OPTIONS = [
  { key: 'automatic', label: 'Automático', icon: 'time-outline' },
  { key: 'light', label: 'Claro', icon: 'sunny-outline' },
  { key: 'dark', label: 'Escuro', icon: 'moon-outline' },
];

const COLLECTIONS = [
  { key: 'balcao-cidadao', label: 'Balcão', icon: 'card-account-details-outline', color: portalTheme.primary, bg: 'rgba(2, 90, 161, 0.1)' },
  { key: 'ouvidoria', label: 'Ouvidoria', icon: 'bullhorn-outline', color: '#0f766e', bg: 'rgba(15, 118, 110, 0.1)' },
  { key: 'procuradoria-mulher', label: 'Mulher', icon: 'gender-female', color: '#db2777', bg: 'rgba(219, 39, 119, 0.1)' },
];

function normalizeDate(item) {
  return item.createdAt?.toMillis?.() ||
    item.dataManifestacao?.toMillis?.() ||
    item.updatedAt?.toMillis?.() ||
    item.createdAt ||
    item.dataManifestacao ||
    0;
}

function formatDate(value) {
  const timestamp = typeof value === 'number' ? value : new Date(value).getTime();
  if (!timestamp || Number.isNaN(timestamp)) return 'Sem data';
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(timestamp));
}

function formatBirthDate(value) {
  if (!value) return 'Não informada';
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return `${text.slice(8, 10)}/${text.slice(5, 7)}/${text.slice(0, 4)}`;
  return text;
}

function getStatusInfo(status) {
  switch (status) {
    case 'Concluído':
    case 'Agendado':
      return { label: status, color: '#0f766e', bg: 'rgba(15, 118, 110, 0.1)' };
    case 'Cancelado':
      return { label: 'Cancelado', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.1)' };
    case 'Pendente':
    case 'Recebida':
      return { label: status, color: portalTheme.primary, bg: 'rgba(2, 90, 161, 0.1)' };
    default:
      return { label: status || 'Aguardando', color: '#7c3aed', bg: 'rgba(124, 58, 237, 0.1)' };
  }
}

function getRequestTitle(item) {
  return item.tipoServico || item.tipoManifestacao || item.assunto || item.serviceName || item.description || 'Solicitação';
}

function getAvatarUri(form = {}, userData = {}) {
  const safeForm = form || {};
  const safeUserData = userData || {};

  return safeForm.avatarUri ||
    safeForm.avatarUrl ||
    safeUserData.avatarUrl ||
    safeForm.avatarBase64 ||
    safeUserData.avatarBase64 ||
    null;
}

export default function PerfilScreen({ navigation }) {
  const { user, logout } = useContext(AuthContext);
  const { themePreference, setThemePreference } = useThemePreference();
  const [userData, setUserData] = useState(null);
  const [form, setForm] = useState({});
  const [requests, setRequests] = useState([]);
  const [beneficiaryCount, setBeneficiaryCount] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const flipValue = useRef(new Animated.Value(0)).current;
  const profileCompletion = getProfileCompletion({
    ...userData,
    name: userData?.name || user?.displayName,
    avatarUrl: getAvatarUri(form, userData),
  }, user?.email);
  const profileLevel = getProfileLevel(profileCompletion);
  const frontRotation = flipValue.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '90deg', '90deg'] });
  const backRotation = flipValue.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-90deg', '-90deg', '0deg'] });
  const frontOpacity = flipValue.interpolate({ inputRange: [0, 0.48, 0.5], outputRange: [1, 1, 0] });
  const backOpacity = flipValue.interpolate({ inputRange: [0, 0.5, 0.52, 1], outputRange: [0, 0, 1, 1] });

  useEffect(() => {
    if (!user) return undefined;

    const unsubscribe = onSnapshot(doc(firestore, 'users', user.uid), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setUserData(data);
        setForm(data);
      }
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) {
      setBeneficiaryCount(0);
      return undefined;
    }

    const beneficiariesQuery = query(
      collection(firestore, 'balcao'),
      where('userId', '==', user.uid),
    );
    return onSnapshot(beneficiariesQuery, snapshot => {
      const count = snapshot.docs.filter(docSnap => {
        const item = docSnap.data();
        return item.type === 'beneficiario' && (item.flavorId === flavorId || !item.flavorId);
      }).length;
      setBeneficiaryCount(count);
    }, error => {
      console.error('Erro ao contar beneficiários:', error);
      setBeneficiaryCount(0);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;

    const latestByCollection = {};

    const applyRequests = () => {
      const combined = Object.values(latestByCollection)
        .flat()
        .sort((a, b) => b.sortDate - a.sortDate);

      setRequests(combined);
    };

    const unsubscribes = COLLECTIONS.map((source) => {
      const requestsQuery = query(
        collection(firestore, source.key),
        where('userId', '==', user.uid),
      );

      return onSnapshot(
        requestsQuery,
        (snapshot) => {
          latestByCollection[source.key] = snapshot.docs
            .map((docSnap) => {
              const data = docSnap.data();
              return {
                ...data,
                id: docSnap.id,
                originCollection: source.key,
                sourceLabel: source.label,
                sourceIcon: source.icon,
                sourceColor: source.color,
                sourceBg: source.bg,
                sortDate: normalizeDate(data),
              };
            })
            .filter((item) => item.flavorId === flavorId || !item.flavorId);

          applyRequests();
        },
        (error) => {
          console.error(`Erro ao carregar atendimentos de ${source.key}:`, error);
        },
      );
    });

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [user]);

  const stats = useMemo(() => {
    const byKey = requests.reduce((acc, item) => {
      acc[item.originCollection] = (acc[item.originCollection] || 0) + 1;
      return acc;
    }, {});

    return {
      balcao: byKey['balcao-cidadao'] || 0,
      ouvidoria: byKey.ouvidoria || 0,
      procuradoria: byKey['procuradoria-mulher'] || 0,
    };
  }, [requests]);

  const handleLogout = () => {
    Alert.alert('Sair', 'Deseja realmente sair da conta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', onPress: logout, style: 'destructive' },
    ]);
  };

  const flipProfileCard = useCallback(() => {
    const nextShowBack = !showBack;
    setShowBack(nextShowBack);
    Animated.timing(flipValue, {
      toValue: nextShowBack ? 1 : 0,
      duration: 700,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [flipValue, showBack]);

  const flipPanResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) >= 48) flipProfileCard();
    },
  }), [flipProfileCard]);

  const openRequest = (item) => {
    let destination = 'BalcaoDetalhe';
    if (item.originCollection === 'ouvidoria') destination = 'OuvidoriaDetalhe';
    if (item.originCollection === 'procuradoria-mulher') destination = 'ProcuradoriaDetalhe';

    navigation.navigate(destination, { item });
  };

  const avatarUri = getAvatarUri(form, userData);

  const visibleRequests = requests.slice(0, 5);

  return (
    <Container>
      <Content contentContainerStyle={{ paddingBottom: 140 }}>
        <ProfileCard {...flipPanResponder.panHandlers}>
          <FlipFace style={{ opacity: frontOpacity, transform: [{ perspective: 1000 }, { rotateY: frontRotation }] }}>
            <IdentityGradient>
              <IdentityTop>
                <LevelPanel>
                  <LevelSummary>
                    <LevelBadge color={profileLevel.color}>
                      <MaterialCommunityIcons name={profileLevel.icon} size={14} color={profileLevel.color} />
                      <LevelText>Nível {profileLevel.name}</LevelText>
                    </LevelBadge>
                    <CompletionText>{profileCompletion}% preenchido</CompletionText>
                  </LevelSummary>
                  <CompletionTrack>
                    <CompletionFill completion={profileCompletion} color={profileLevel.color} />
                  </CompletionTrack>
                </LevelPanel>
                <FlipButton
                  onPress={flipProfileCard}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel="Ver mais dados pessoais"
                >
                  <Ionicons name="return-up-back-outline" size={21} color="#ffffff" />
                </FlipButton>
              </IdentityTop>
              <IdentityBody>
                <IdentityDetails>
                  <ProfileName numberOfLines={2}>{userData?.name || user?.displayName || 'Usuário'}</ProfileName>
                  <ProfileEmail numberOfLines={1}>{user?.email || userData?.email || 'Email não informado'}</ProfileEmail>
                  <IdentityLabel>CPF</IdentityLabel>
                  <IdentityValue>{userData?.cpf || 'Não informado'}</IdentityValue>
                  <RolePill><RoleText>{form.tipo || userData?.tipo || 'Cidadão'}</RoleText></RolePill>
                </IdentityDetails>
                <AvatarButton activeOpacity={0.75} onPress={() => navigation.navigate('PerfilDadosPessoais')}>
                  <AvatarBox>
                    {avatarUri ? <AvatarImage source={{ uri: avatarUri }} /> : (
                      <AvatarPlaceholder><Ionicons name="person" size={42} color="rgba(255,255,255,0.85)" /></AvatarPlaceholder>
                    )}
                  </AvatarBox>
                  <EditIconCircle><MaterialCommunityIcons name="account-edit-outline" size={17} color="#fff" /></EditIconCircle>
                </AvatarButton>
              </IdentityBody>
              <StatsRow>
                <StatBox onPress={() => navigation.navigate('MeusAtendimentos', { source: 'balcao-cidadao' })}>
                  <StatNumber>{stats.balcao}</StatNumber>
                  <StatLabel>Balcão</StatLabel>
                </StatBox>
                <StatBox onPress={() => navigation.navigate('MeusAtendimentos', { source: 'ouvidoria' })}>
                  <StatNumber>{stats.ouvidoria}</StatNumber>
                  <StatLabel>Ouvidoria</StatLabel>
                </StatBox>
                <StatBox onPress={() => navigation.navigate('MeusAtendimentos', { source: 'procuradoria-mulher' })}>
                  <StatNumber>{stats.procuradoria}</StatNumber>
                  <StatLabel>Mulher</StatLabel>
                </StatBox>
                <StatBox>
                  <StatNumber>{beneficiaryCount}</StatNumber>
                  <StatLabel>Beneficiários</StatLabel>
                </StatBox>
              </StatsRow>
            </IdentityGradient>
          </FlipFace>
          <BackFace style={{ opacity: backOpacity, transform: [{ perspective: 1000 }, { rotateY: backRotation }] }}>
            <BackGradient>
              <BackHeader>
                <View />
                <FlipButton
                  onPress={flipProfileCard}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar ao cartão principal"
                >
                  <Ionicons name="return-up-back-outline" size={21} color="#ffffff" />
                </FlipButton>
              </BackHeader>
              <BackGrid>
                <BackField>
                  <BackLabel>Telefone</BackLabel>
                  <BackValue>{userData?.phone || userData?.telefone || 'Não informado'}</BackValue>
                </BackField>
                <BackField>
                  <BackLabel>Data de nascimento</BackLabel>
                  <BackValue>{formatBirthDate(userData?.dataNascimento)}</BackValue>
                </BackField>
                <BackField>
                  <BackLabel>Estado civil</BackLabel>
                  <BackValue>{userData?.estadoCivil || 'Não informado'}</BackValue>
                </BackField>
                <BackField>
                  <BackLabel>Sexo</BackLabel>
                  <BackValue>{userData?.sexo || 'Não informado'}</BackValue>
                </BackField>
                <BackField wide>
                  <BackLabel>Endereço</BackLabel>
                  <BackValue>
                    {[userData?.address || userData?.endereco, userData?.numero, userData?.complemento]
                      .filter(Boolean).join(', ') || 'Não informado'}
                  </BackValue>
                </BackField>
                <BackField wide>
                  <BackLabel>Localidade</BackLabel>
                  <BackValue>
                    {[userData?.neighborhood || userData?.bairro, userData?.city, userData?.state || userData?.uf, userData?.cep]
                      .filter(Boolean).join(' · ') || 'Não informada'}
                  </BackValue>
                </BackField>
              </BackGrid>
            </BackGradient>
          </BackFace>
        </ProfileCard>

        <Section>
          <SectionTitle>Conta</SectionTitle>
          <SettingsCard>
            <ProfileActions>
              <ProfileAction activeOpacity={0.78} onPress={() => navigation.navigate('PerfilDadosPessoais')}>
                <ProfileActionIcon>
                  <Ionicons name="person-outline" size={19} color={portalTheme.primary} />
                </ProfileActionIcon>
                <ProfileActionTextGroup>
                  <ProfileActionTitle>Dados pessoais</ProfileActionTitle>
                  <ProfileActionSubtitle>Cadastro, endereço e foto de perfil</ProfileActionSubtitle>
                </ProfileActionTextGroup>
                <Ionicons name="chevron-forward" size={20} color={portalTheme.muted} />
              </ProfileAction>

              <ProfileAction activeOpacity={0.78} onPress={() => navigation.navigate('PerfilBeneficiarios')}>
                <ProfileActionIcon bg="rgba(15, 118, 110, 0.1)">
                  <MaterialCommunityIcons name="account-heart-outline" size={20} color="#0f766e" />
                </ProfileActionIcon>
                <ProfileActionTextGroup>
                  <ProfileActionTitle>Beneficiários</ProfileActionTitle>
                  <ProfileActionSubtitle>Pessoas vinculadas ao Balcão</ProfileActionSubtitle>
                </ProfileActionTextGroup>
                <Ionicons name="chevron-forward" size={20} color={portalTheme.muted} />
              </ProfileAction>

              <ProfileAction activeOpacity={0.78} onPress={() => navigation.navigate('PerfilSeguranca')}>
                <ProfileActionIcon bg="rgba(124, 58, 237, 0.1)">
                  <Ionicons name="shield-checkmark-outline" size={19} color="#7c3aed" />
                </ProfileActionIcon>
                <ProfileActionTextGroup>
                  <ProfileActionTitle>Segurança</ProfileActionTitle>
                  <ProfileActionSubtitle>Senha e atividades de login</ProfileActionSubtitle>
                </ProfileActionTextGroup>
                <Ionicons name="chevron-forward" size={20} color={portalTheme.muted} />
              </ProfileAction>

              {userData?.tipo === 'Vereador' ? (
                <ProfileAction activeOpacity={0.78} onPress={() => navigation.navigate('VereadorNoticias')}>
                  <ProfileActionIcon bg="rgba(245, 158, 11, 0.12)">
                    <MaterialCommunityIcons name="bullhorn-outline" size={20} color="#d97706" />
                  </ProfileActionIcon>
                  <ProfileActionTextGroup>
                    <ProfileActionTitle>Minhas notícias</ProfileActionTitle>
                    <ProfileActionSubtitle>Comunique-se com os cidadãos</ProfileActionSubtitle>
                  </ProfileActionTextGroup>
                  <Ionicons name="chevron-forward" size={20} color={portalTheme.muted} />
                </ProfileAction>
              ) : null}

              <ProfileAction activeOpacity={0.78} onPress={handleLogout} accessibilityRole="button" accessibilityLabel="Sair da conta">
                <ProfileActionIcon bg="rgba(220, 38, 38, 0.1)">
                  <Ionicons name="log-out-outline" size={19} color={portalTheme.danger} />
                </ProfileActionIcon>
                <ProfileActionTextGroup>
                  <ProfileActionTitle>Sair da conta</ProfileActionTitle>
                  <ProfileActionSubtitle>Encerrar sessão neste dispositivo</ProfileActionSubtitle>
                </ProfileActionTextGroup>
                <Ionicons name="chevron-forward" size={20} color={portalTheme.muted} />
              </ProfileAction>

              <ThemeSettings>
                <ThemeSettingsTitle>Aparência</ThemeSettingsTitle>
                <ThemeSettingsSubtitle>Escolha o tema usado neste dispositivo.</ThemeSettingsSubtitle>
                <ThemeOptions accessibilityRole="radiogroup">
                  {THEME_OPTIONS.map(option => {
                    const selected = themePreference === option.key;
                    return (
                      <ThemeOption
                        key={option.key}
                        selected={selected}
                        activeOpacity={0.72}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={`Tema ${option.label}`}
                        onPress={() => setThemePreference(option.key)}
                      >
                        <Ionicons name={option.icon} size={20} color={selected ? portalTheme.primary : portalTheme.muted} />
                        <ThemeOptionText selected={selected}>{option.label}</ThemeOptionText>
                      </ThemeOption>
                    );
                  })}
                </ThemeOptions>
              </ThemeSettings>
            </ProfileActions>
          </SettingsCard>
        </Section>

        <Section>
          <SectionHeader>
            <SectionTitle>Atendimentos recentes</SectionTitle>
            {requests.length > 0 ? (
              <SectionLink onPress={() => navigation.navigate('MeusAtendimentos')} accessibilityRole="button">
                <SectionLinkText>Ver todos</SectionLinkText>
                <Ionicons name="chevron-forward" size={17} color={portalTheme.primary} />
              </SectionLink>
            ) : null}
          </SectionHeader>

          {visibleRequests.length === 0 ? (
            <PortalCard>
              <TimelineMeta>Você ainda não possui atendimentos registrados.</TimelineMeta>
            </PortalCard>
          ) : visibleRequests.map((item) => {
            const status = getStatusInfo(item.status);

            return (
              <TimelineCard
                key={`${item.originCollection}-${item.id}`}
                activeOpacity={0.78}
                onPress={() => openRequest(item)}
              >
                <TimelineIcon bg={item.sourceBg}>
                  <MaterialCommunityIcons name={item.sourceIcon} size={22} color={item.sourceColor} />
                </TimelineIcon>
                <TimelineInfo>
                  <TimelineTitle numberOfLines={2}>{getRequestTitle(item)}</TimelineTitle>
                  <TimelineMeta>{item.sourceLabel} • {formatDate(item.sortDate)}</TimelineMeta>
                </TimelineInfo>
                <StatusPill bg={status.bg}>
                  <StatusText color={status.color}>{status.label}</StatusText>
                </StatusPill>
              </TimelineCard>
            );
          })}
        </Section>
      </Content>
    </Container>
  );
}
