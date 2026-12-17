import chamberConfig from '../config';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView } from 'react-native';
import styled from 'styled-components/native';
import { firestore } from '../../services/firebaseConfig';
import {
  PortalBackground,
  PortalHeader,
  PortalHeaderRow,
  PortalBackButton,
  PortalTitle,
  PortalTitleGroup,
  PortalSubtitle,
} from '../components/PortalScaffold';
import { AuthContext } from '../context/AuthContext';
import { getNotificationModule } from '../config/mobileModules';
import { portalTheme } from '../styles/portalTheme';

const flavorId = chamberConfig.flavorId;

const Container = styled(PortalBackground)`
  flex: 1;
`;

const HeaderBadge = styled.View`
  width: 42px;
  height: 42px;
  border-radius: 21px;
  align-items: center;
  justify-content: center;
  background-color: rgba(2, 90, 161, 0.1);
  margin-right: 12px;
`;

const NotificationCard = styled.TouchableOpacity`
  background-color: ${({ theme }) => theme.portal.card};
  border-radius: 14px;
  border-width: 1px;
  margin-bottom: 12px;
  padding: 15px;
  border-color: ${props => props.unread ? portalTheme.primary : portalTheme.border};
  shadow-color: #0f172a;
  shadow-offset: 0px 10px;
  shadow-opacity: 0.08;
  shadow-radius: 18px;
  elevation: 3;
`;

const CardRow = styled.View`
  flex-direction: row;
  align-items: flex-start;
`;

const CardIcon = styled.View`
  width: 42px;
  height: 42px;
  border-radius: 21px;
  align-items: center;
  justify-content: center;
  background-color: ${props => props.bg || 'rgba(2, 90, 161, 0.1)'};
  margin-right: 12px;
`;

const CardBody = styled.View`
  flex: 1;
`;

const NotificationTitle = styled.Text`
  font-size: 15px;
  line-height: 19px;
  font-weight: 900;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 5px;
`;

const NotificationDesc = styled.Text`
  font-size: 13px;
  color: ${({ theme }) => theme.portal.muted};
  line-height: 19px;
  margin-bottom: 10px;
`;

const NotificationDate = styled.Text`
  font-size: 12px;
  color: ${({ theme }) => theme.portal.subtle};
  font-weight: 700;
`;

const EmptyState = styled.View`
  align-items: center;
  padding: 46px 22px;
`;

const EmptyText = styled.Text`
  margin-top: 12px;
  color: ${({ theme }) => theme.portal.muted};
  font-size: 14px;
  font-weight: 800;
  text-align: center;
`;

const FilterBar = styled.View`
  padding: 12px 18px 8px;
`;

const FilterChip = styled.TouchableOpacity`
  min-height: 36px;
  padding: 0 13px;
  border-radius: 18px;
  border-width: 1px;
  border-color: ${({ active, theme }) => active ? theme.portal.button : theme.portal.border};
  background-color: ${({ active, theme }) => active ? theme.portal.button : theme.portal.card};
  align-items: center;
  justify-content: center;
  margin-right: 8px;
`;

const FilterText = styled.Text`
  color: ${({ active, theme }) => active ? theme.portal.buttonText : theme.portal.muted};
  font-size: 12px;
  font-weight: 900;
`;

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'unread', label: 'Não lidas' },
  { id: 'balcao', label: 'Balcão' },
  { id: 'procuradoria', label: 'Mulher' },
  { id: 'tvCamara', label: 'TV Câmara' },
  { id: 'vereadores', label: 'Vereadores' },
  { id: 'ouvidoria', label: 'Ouvidoria' },
  { id: 'noticias', label: 'Notícias' },
  { id: 'mensagens', label: 'Mensagens' },
  { id: 'avaliacoes', label: 'Avaliações' },
  { id: 'radioWeb', label: 'Rádio' },
  { id: 'esic', label: 'e-SIC' },
  { id: 'protocolo', label: 'Protocolo' },
  { id: 'piel', label: 'PIEL' },
  { id: 'microempreendedor', label: 'Negócios' },
];

const getNotificationRoute = (notification = {}) => {
  const data = notification.data || {};

  if (data.type === 'service-evaluation' || notification.source === 'service-evaluation') {
    if (notification.evaluated === true) return null;
    return {
      name: 'AvaliarAtendimento',
      params: {
        protocolo: data.protocolo || data.solicitacaoId || notification.protocolo,
        notificationId: notification.id,
      },
    };
  }

  if (data.screen === 'TvCamara') {
    return {
      name: 'TvCamara',
      params: { videoId: data.videoId },
    };
  }

  if (data.screen === 'AdminProcuradoria') {
    return {
      name: 'AdminProcuradoria',
      params: { alertId: data.alertId },
    };
  }

  if (data.screen === 'NoticiaDetalhe' || data.type === 'news') {
    return {
      name: 'NoticiaDetalhe',
      params: {
        id: data.id || data.noticiaId || data.protocolo,
      },
    };
  }

  if (data.screen === 'MeusAtendimentos' || data.collection) {
    return {
      name: 'MeusAtendimentos',
      params: {
        source: data.source || data.collection || 'balcao-cidadao',
        solicitacaoId: data.solicitacaoId || data.protocolo,
      },
    };
  }

  if (data.screen) {
    return {
      name: data.screen,
      params: data,
    };
  }

  return null;
};

function getNotificationIcon(notification) {
  const data = notification.data || {};

  if (data.type === 'panic-alert') {
    return { icon: 'alarm-light-outline', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)' };
  }

  if (data.type === 'service-evaluation' || notification.source === 'service-evaluation') {
    return { icon: 'star-outline', color: '#b45309', bg: 'rgba(245, 158, 11, 0.12)' };
  }

  if (data.screen === 'TvCamara') {
    return { icon: 'television-play', color: '#0f172a', bg: 'rgba(15, 23, 42, 0.1)' };
  }

  if (data.screen === 'NoticiaDetalhe' || data.type === 'news') {
    return { icon: 'newspaper-variant-outline', color: portalTheme.primary, bg: 'rgba(2, 90, 161, 0.1)' };
  }

  if (data.collection === 'procuradoria-mulher' || data.source === 'procuradoria-mulher') {
    return { icon: 'gender-female', color: '#db2777', bg: 'rgba(219, 39, 119, 0.1)' };
  }

  if (data.collection === 'ouvidoria' || data.source === 'ouvidoria') {
    return { icon: 'bullhorn-outline', color: '#0f766e', bg: 'rgba(15, 118, 110, 0.1)' };
  }

  return { icon: 'message-text-outline', color: portalTheme.primary, bg: 'rgba(2, 90, 161, 0.1)' };
}

export default function NotificacoesScreen({ navigation, route }) {
  const { user } = useContext(AuthContext);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('all');
  const isTabScreen = route?.name === 'Mensagens';

  useEffect(() => {
    if (!user) return undefined;

    const q = query(
      collection(firestore, 'notifications'),
      where('flavorId', '==', flavorId),
      where('userId', '==', user.uid),
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const data = [];
      const userEmail = user?.email ? String(user.email).toLowerCase() : '';

      snapshot.forEach((docSnap) => {
        const notification = docSnap.data();
        const notificationEmail = notification.userEmail ? String(notification.userEmail).toLowerCase() : '';
        const isTargetUser = notification.userId === user.uid || (notificationEmail && notificationEmail === userEmail);
        const isRead = notification.read === true || notification.isRead === true;

        const createdAt = notification.createdAt?.toMillis
          ? notification.createdAt.toMillis()
          : (notification.createdAt || notification.timestamp || (notification.migratedAt ? new Date(notification.migratedAt).getTime() : 0));

        if (isTargetUser) {
          data.push({
            id: docSnap.id,
            ...notification,
            createdAt,
            unread: !isRead,
          });

        }
      });

      data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setNotifications(data);
      setLoading(false);
    }, (error) => {
      console.error('Erro no listener de notificações:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const unreadCount = useMemo(() => notifications.filter((item) => item.unread).length, [notifications]);

  const filteredNotifications = useMemo(() => notifications.filter(notification => {
    if (activeFilter === 'unread') return notification.unread;
    if (activeFilter === 'all') return true;
    return getNotificationModule(notification) === activeFilter;
  }), [notifications, activeFilter]);

  const availableFilters = useMemo(() => FILTERS.filter(filter =>
    filter.id === 'all' || filter.id === 'unread' ||
    notifications.some(notification => getNotificationModule(notification) === filter.id)
  ), [notifications]);

  const handleNotificationPress = (notification) => {
    if (notification.unread) {
      setNotifications(current => current.map(item => item.id === notification.id
        ? { ...item, unread: false, read: true, isRead: true }
        : item));
      updateDoc(doc(firestore, 'notifications', notification.id), { read: true, isRead: true })
        .catch(error => {
          console.error('Erro ao marcar notificação como lida:', error);
          setNotifications(current => current.map(item => item.id === notification.id
            ? { ...item, unread: true, read: false, isRead: false }
            : item));
        });
    }

    const targetRoute = getNotificationRoute(notification);

    if (targetRoute) {
      navigation.navigate(targetRoute.name, targetRoute.params);
    }
  };

  const renderItem = ({ item }) => {
    const targetRoute = getNotificationRoute(item);
    const icon = getNotificationIcon(item);

    return (
      <NotificationCard
        unread={item.unread}
          activeOpacity={targetRoute || item.unread ? 0.76 : 1}
        onPress={() => handleNotificationPress(item)}
          disabled={!targetRoute && !item.unread}
      >
        <CardRow>
          <CardIcon bg={icon.bg}>
            <MaterialCommunityIcons name={icon.icon} size={22} color={icon.color} />
          </CardIcon>
          <CardBody>
            <NotificationTitle>{item.tituloNotification || 'Mensagem'}</NotificationTitle>
            <NotificationDesc>{item.descricaoNotification || 'Você recebeu uma nova mensagem.'}</NotificationDesc>
            {item.evaluated === true && (
              <NotificationDate style={{ color: portalTheme.success, marginBottom: 6 }}>
                Avaliação enviada
              </NotificationDate>
            )}
            <NotificationDate>
              {item.createdAt ? new Date(item.createdAt).toLocaleString('pt-BR') : ''}
            </NotificationDate>
          </CardBody>
        </CardRow>
      </NotificationCard>
    );
  };

  return (
    <Container>
      <PortalHeader compact>
        <PortalHeaderRow>
          {isTabScreen ? (
            <HeaderBadge>
              <Ionicons name="chatbubbles-outline" size={22} color={portalTheme.primary} />
            </HeaderBadge>
          ) : (
            <PortalBackButton onPress={() => navigation.goBack()} activeOpacity={0.75}>
              <Ionicons name="arrow-back" size={22} color={portalTheme.primary} />
            </PortalBackButton>
          )}
          <PortalTitleGroup>
            <PortalTitle>{isTabScreen ? 'Mensagens' : 'Notificações'}</PortalTitle>
            <PortalSubtitle>
              {unreadCount > 0
                ? `${unreadCount} notificação${unreadCount > 1 ? 'ões' : ''} não lida${unreadCount > 1 ? 's' : ''}.`
                : 'Acompanhe atualizações, retornos e avisos importantes.'}
            </PortalSubtitle>
          </PortalTitleGroup>
        </PortalHeaderRow>
      </PortalHeader>

      <FilterBar>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {availableFilters.map(filter => (
            <FilterChip
              key={filter.id}
              active={activeFilter === filter.id}
              onPress={() => setActiveFilter(filter.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: activeFilter === filter.id }}
            >
              <FilterText active={activeFilter === filter.id}>{filter.label}</FilterText>
            </FilterChip>
          ))}
        </ScrollView>
      </FilterBar>

      {loading ? (
        <ActivityIndicator size="large" color={portalTheme.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={filteredNotifications}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 18, paddingBottom: isTabScreen ? 124 : 42 }}
          ListEmptyComponent={
            <EmptyState>
              <MaterialCommunityIcons name="message-text-outline" size={38} color={portalTheme.primary} />
              <EmptyText>{activeFilter === 'unread'
                ? 'Não há notificações não lidas.'
                : 'Nenhuma notificação encontrada para este filtro.'}</EmptyText>
            </EmptyState>
          }
        />
      )}
    </Container>
  );
}
