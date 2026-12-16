import chamberConfig from '../config';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { collection, deleteDoc, doc, getDoc, onSnapshot, query, runTransaction, where } from 'firebase/firestore';
import { useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Text, TouchableOpacity, View } from 'react-native';
import styled, { useTheme } from 'styled-components/native';
import { firestore } from '../../services/firebaseConfig';
import { AuthContext } from '../context/AuthContext';
import { appointmentQrUrl } from '../utils/appointmentQr';
import { APPOINTMENT_DATE_LIMIT_MESSAGE, getAppointmentDateLimitMessage, getAppointmentDateMax } from '../utils/appointmentDateLimit';

const flavorId = chamberConfig.flavorId;

const getStartOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

const isBeforeToday = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return true;
  const normalizedDate = new Date(date);
  normalizedDate.setHours(0, 0, 0, 0);
  return normalizedDate < getStartOfToday();
};

const padDatePart = (value) => String(value).padStart(2, '0');
const formatLocalDate = (date) => `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
const normalizeSlotList = (value) => {
    if (!value) return [];
    if (Array.isArray(value)) return value.filter(Boolean);
    if (typeof value === 'object') return Object.values(value).filter(Boolean);
    return [];
};
const normalizeBookedSlots = (value) => {
    if (!value) return [];
    if (Array.isArray(value)) return value.filter(Boolean);
    if (typeof value === 'object') return Object.entries(value).map(([key, bookedValue]) => (bookedValue === true ? key : bookedValue)).filter(Boolean);
    return [];
};

const Container = styled.View`
  flex: 1;
  background-color: ${({ theme }) => theme.portal.page};
`;

const Header = styled(LinearGradient).attrs(({ theme }) => ({
  colors: theme.gradients.page,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
}))`
  padding: 54px 20px 22px;
`;

const BackButton = styled.TouchableOpacity`
  width: 42px;
  height: 42px;
  border-radius: 21px;
  background-color: ${({ theme }) => theme.mode === 'dark' ? 'rgba(16,37,54,0.9)' : 'rgba(255,255,255,0.82)'};
  align-items: center;
  justify-content: center;
  margin-bottom: 18px;
`;

const HeaderTitle = styled.Text`
  font-size: 28px;
  line-height: 34px;
  font-weight: 900;
  color: ${({ theme }) => theme.portal.text};
`;

const HeaderSubtitle = styled.Text`
  color: ${({ theme }) => theme.portal.muted};
  font-size: 14px;
  line-height: 20px;
  font-weight: 700;
  margin-top: 6px;
`;

const ListContainer = styled.View`
  flex: 1;
  padding: 18px;
`;

const FilterRow = styled.View`
  flex-direction: row;
  gap: 8px;
  margin-bottom: 16px;
`;

const FilterButton = styled.TouchableOpacity`
  flex: 1;
  min-height: 42px;
  border-radius: 14px;
  overflow: hidden;
  background-color: ${({ active, theme }) => active ? theme.portal.primary : theme.portal.card};
  border-width: 1px;
  border-color: ${({ active, theme }) => active ? theme.portal.primary : theme.portal.border};
`;

const FilterGradient = styled(LinearGradient).attrs(props => ({
  colors: props.active ? props.theme.gradients.primary : [props.theme.portal.card, props.theme.portal.page],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
}))`
  flex: 1;
  align-items: center;
  justify-content: center;
`;

const FilterText = styled.Text`
  color: ${({ active, theme }) => active ? '#ffffff' : theme.portal.muted};
  font-size: 12px;
  font-weight: 900;
`;

const RequestCard = styled.View`
  background-color: ${({ theme }) => theme.portal.card};
  border-radius: 16px;
  padding: 14px;
  margin-bottom: 12px;
  flex-direction: row;
  align-items: center;
  shadow-color: #000;
  shadow-offset: 0px 2px;
  shadow-opacity: 0.05;
  shadow-radius: 4px;
  elevation: 2;
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
`;

const IconWrapper = styled.View`
  width: 45px;
  height: 45px;
  border-radius: 22.5px;
  background-color: ${({ bgColor, theme }) => bgColor || `${theme.portal.primary}15`};
  justify-content: center;
  align-items: center;
  margin-right: 15px;
`;

const InfoSection = styled.View`
  flex: 1;
`;

const RequestTitle = styled.Text`
  font-size: 15px;
  font-weight: 900;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 4px;
`;

const RequestDate = styled.Text`
  font-size: 12px;
  color: ${({ theme }) => theme.portal.muted};
  margin-bottom: 2px;
`;

const StatusTag = styled.View`
  background-color: ${({ bgColor, theme }) => bgColor || theme.portal.pageAlt};
  padding: 5px 9px;
  border-radius: 999px;
  align-self: flex-start;
  margin-top: 5px;
`;

const StatusText = styled.Text`
  font-size: 10px;
  font-weight: bold;
  color: ${({ textColor, theme }) => textColor || theme.portal.muted};
  text-transform: uppercase;
`;

const FormContainer = styled.View`
  margin-top: 15px;
  padding-top: 15px;
  border-top-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
`;

const Label = styled.Text`
  font-size: 13px;
  font-weight: bold;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 8px;
`;

const SlotContainer = styled.View`
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 5px;
  margin-bottom: 15px;
`;

const SlotButton = styled.TouchableOpacity`
  padding: 8px 12px;
  border-radius: 20px;
  background-color: ${({ selected, theme }) => selected ? theme.portal.primary : theme.portal.pageAlt};
  margin-right: 8px;
  margin-bottom: 8px;
  border-width: 1px;
  border-color: ${({ selected, theme }) => selected ? theme.portal.primary : theme.portal.border};
`;

const SlotText = styled.Text`
  color: ${({ selected, theme }) => selected ? '#fff' : theme.portal.text};
  font-size: 12px;
  font-weight: 600;
`;

const SubmitBtn = styled.TouchableOpacity`
  background-color: ${({ theme }) => theme.portal.primary};
  padding: 10px;
  border-radius: 8px;
  align-items: center;
`;

const SubmitBtnText = styled.Text`
  color: #fff;
  font-weight: 600;
  font-size: 14px;
`;

const AgendamentoInlineForm = ({ solicitacaoId }) => {
    const theme = useTheme();
    const [appointmentDate, setAppointmentDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [appointmentTime, setAppointmentTime] = useState('');
    const [availability, setAvailability] = useState(null);
    const [bookedSlots, setBookedSlots] = useState({});
    const [blockedDates, setBlockedDates] = useState([]);
    const [availableTimes, setAvailableTimes] = useState([]);
    const [loadingConfig, setLoadingConfig] = useState(true);
    const [scheduling, setScheduling] = useState(false);

    useEffect(() => {
        const fetchConfig = async () => {
            try {
                const availabilityRef = doc(firestore, 'balcao-config', 'availability');
                const bookedSlotsRef = doc(firestore, 'balcao-config', 'bookedSlots');
                const blockedDatesRef = doc(firestore, 'balcao-config', 'blockedDates');

                const [availSnap, bookedSnap, blockedSnap] = await Promise.all([
                    getDoc(availabilityRef), getDoc(bookedSlotsRef), getDoc(blockedDatesRef)
                ]);

                if (availSnap.exists()) setAvailability(availSnap.data());
                if (bookedSnap.exists()) setBookedSlots(bookedSnap.data());

                let manualBlocked = [];
                if (blockedSnap.exists()) {
                    const data = blockedSnap.data();
                    manualBlocked = data.dates || data.blockedDates || [];
                }

                    const currentYear = new Date().getFullYear();
                    const years = [currentYear, currentYear + 1];
                    let holidays = [];

                    await Promise.all(years.map(async (year) => {
                        // Feriados Locais Fixos (Exemplo)
                        holidays.push(`05/02/${year}`);
                        holidays.push(`01/11/${year}`);
                        holidays.push(`19/03/${year}`);
                        try {
                            const res = await fetch(`https://brasilapi.com.br/api/feriados/v1/${year}`);
                            if (res.ok) {
                                const hData = await res.json();
                                const formatted = hData.map(h => {
                                    const [y, m, d] = h.date.split('-');
                                    return `${d}/${m}/${y}`;
                                });
                                holidays = [...holidays, ...formatted];
                            }
                        } catch (error) {
                            console.log("Erro ao buscar feriados", error);
                        }
                    }));

                    const allBlockedDates = [...new Set([...manualBlocked, ...holidays])];
                    setBlockedDates(allBlockedDates);
            } catch (error) {
                console.error("Erro ao carregar configurações de agenda", error);
            } finally {
                setLoadingConfig(false);
            }
        };

        fetchConfig();
    }, []);

    useEffect(() => {
        if (!availability) return;

        if (isBeforeToday(appointmentDate)) {
            setAvailableTimes([]);
            setAppointmentTime('');
            return;
        }

        // Formata data para bater com o padrão Web (YYYY-MM-DD para chaves e DD/MM/YYYY para bloqueios)
        const day = padDatePart(appointmentDate.getDate());
        const month = padDatePart(appointmentDate.getMonth() + 1);
        const dateISO = formatLocalDate(appointmentDate);
        const dateBR = `${day}/${month}/${appointmentDate.getFullYear()}`;

        if (blockedDates.includes(dateBR)) {
            setAvailableTimes([]);
            setAppointmentTime('');
            return;
        }

        const dayOfWeek = appointmentDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        const allSlotsForDay = normalizeSlotList(availability[dayOfWeek]);
        const existingBookings = normalizeBookedSlots(bookedSlots[dateISO]);

        const freeSlots = allSlotsForDay.filter(slot => !existingBookings.includes(slot));
        setAvailableTimes(freeSlots);
        setAppointmentTime('');
    }, [appointmentDate, availability, bookedSlots, blockedDates]);

    const onDateChange = (event, selectedDate) => {
        setShowDatePicker(false);
        if (selectedDate) {
            if (getAppointmentDateLimitMessage(selectedDate)) {
                Alert.alert('Data fora do prazo', APPOINTMENT_DATE_LIMIT_MESSAGE);
                setAppointmentTime('');
                return;
            }
            if (isBeforeToday(selectedDate)) {
                Alert.alert('Data inválida', 'Não é possível agendar para uma data anterior a hoje.');
                setAppointmentTime('');
                return;
            }
            setAppointmentDate(selectedDate);
        }
    };

    const handleSchedule = async () => {
        if (!appointmentTime) return;
        if (getAppointmentDateLimitMessage(appointmentDate)) {
            Alert.alert('Data fora do prazo', APPOINTMENT_DATE_LIMIT_MESSAGE);
            return;
        }
        if (isBeforeToday(appointmentDate)) {
            Alert.alert('Data inválida', 'Não é possível agendar para uma data anterior a hoje.');
            setAppointmentTime('');
            return;
        }
        setScheduling(true);
        const dateISO = formatLocalDate(appointmentDate);

        try {
            const bookedSlotRef = doc(firestore, 'balcao-config', 'bookedSlots');
            const solicitacaoRef = doc(firestore, 'balcao-cidadao', solicitacaoId);

            await runTransaction(firestore, async (transaction) => {
                const configSnap = await transaction.get(bookedSlotRef);
                
                let existing = [];
                if (configSnap.exists()) {
                    const data = configSnap.data();
                    existing = normalizeBookedSlots(data[dateISO]);
                }

                if (existing.includes(appointmentTime)) {
                    throw new Error("Este horário acabou de ser ocupado. Por favor, escolha outro.");
                }

                transaction.update(solicitacaoRef, {
                    status: 'Agendado',
                    appointmentDate: appointmentDate.toLocaleDateString('pt-BR'),
                    appointmentTime: appointmentTime,
                    appointmentQrCode: appointmentQrUrl({ collection: 'balcao-cidadao', id: solicitacaoId, module: 'balcao', appointmentDate: dateISO, appointmentTime })
                });

                transaction.set(bookedSlotRef, {
                    [dateISO]: [...existing, appointmentTime]
                }, { merge: true });
            });

            alert('Agendamento confirmado com sucesso!');
        } catch (error) {
            alert(error.message || 'Erro ao agendar horário.');
        } finally {
            setScheduling(false);
        }
    };

    if (loadingConfig) {
        return (
            <FormContainer>
                <ActivityIndicator size="small" color={theme.portal.primary} />
            </FormContainer>
        );
    }

    return (
        <FormContainer>
            <Label>Escolha a Data</Label>
            <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                style={{ padding: 10, backgroundColor: theme.portal.pageAlt, borderRadius: 8, marginBottom: 15, flexDirection: 'row', justifyContent: 'space-between', borderWidth: 1, borderColor: theme.portal.border }}
            >
                <Text style={{ color: theme.portal.text }}>{appointmentDate.toLocaleDateString('pt-BR')}</Text>
                <Ionicons name="calendar" size={18} color={theme.portal.primary} />
            </TouchableOpacity>

            {showDatePicker && (
                <DateTimePicker
                    value={appointmentDate}
                    mode="date"
                    display="default"
                    onChange={onDateChange}
                    minimumDate={new Date()}
                    maximumDate={getAppointmentDateMax()}
                />
            )}

            <Label>Horários Disponíveis</Label>
            <SlotContainer>
                {availableTimes.length > 0 ? (
                    availableTimes.map(time => (
                        <SlotButton
                            key={time}
                            selected={appointmentTime === time}
                            onPress={() => setAppointmentTime(time)}
                        >
                            <SlotText selected={appointmentTime === time}>{time}</SlotText>
                        </SlotButton>
                    ))
                ) : (
                    <Text style={{ color: theme.portal.muted, fontStyle: 'italic', fontSize: 12 }}>
                        Nenhum horário disponível para esta data.
                    </Text>
                )}
            </SlotContainer>

            <SubmitBtn disabled={!appointmentTime || scheduling} onPress={handleSchedule} style={{ opacity: (!appointmentTime || scheduling) ? 0.5 : 1 }}>
                {scheduling ? <ActivityIndicator size="small" color="#fff" /> : <SubmitBtnText>Confirmar Agendamento</SubmitBtnText>}
            </SubmitBtn>
        </FormContainer>
    );
};

export default function MeusAtendimentosScreen({ navigation, route }) {
  const theme = useTheme();
  const { user } = useContext(AuthContext);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('todos');
  const { source, solicitacaoId } = route.params || {};
  const autoOpenedRequestId = useRef(null);

  useEffect(() => {
    if (!user) return;

    let basePath = 'solicitacoes'; // Rota padrão
    if (source === 'balcao-cidadao') {
      basePath = 'balcao-cidadao';
    } else if (source === 'ouvidoria') {
      basePath = 'ouvidoria';
    } else if (source === 'procuradoria-mulher') {
      basePath = 'procuradoria-mulher';
    }

    const requestsQuery = query(
      collection(firestore, basePath),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      requestsQuery,
      (snapshot) => {
        const data = [];
        snapshot.forEach(docSnap => {
          const item = docSnap.data();
          // Filter by flavorId locally to avoid needing a composite index
          if (item.flavorId === flavorId || !item.flavorId) {
            data.push({
              ...item,
              id: docSnap.id,
              originCollection: basePath,
              // Handle Firestore timestamps
              createdAt: item.createdAt?.toMillis ? item.createdAt.toMillis() : item.createdAt,
              dataManifestacao: item.dataManifestacao?.toMillis ? item.dataManifestacao.toMillis() : item.dataManifestacao
            });
          }
        });
        
        // Sort locally for 'desc' order
        data.sort((a, b) => (b.dataManifestacao || b.createdAt || 0) - (a.dataManifestacao || a.createdAt || 0));

        setRequests(data);
        setLoading(false);
      },
      (error) => {
        console.error(error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, source]);

  useEffect(() => {
    if (loading || !solicitacaoId || requests.length === 0 || autoOpenedRequestId.current === solicitacaoId) return;

    const selectedRequest = requests.find((request) => request.id === solicitacaoId);
    if (!selectedRequest) return;

    let destination = 'BalcaoDetalhe';
    if (selectedRequest.originCollection === 'ouvidoria') destination = 'OuvidoriaDetalhe';
    if (selectedRequest.originCollection === 'procuradoria-mulher') destination = 'ProcuradoriaDetalhe';

    autoOpenedRequestId.current = solicitacaoId;
    navigation.push(destination, { item: selectedRequest });
  }, [loading, navigation, requests, solicitacaoId]);

    const getStatusInfo = (status) => {
    switch (status) {
      case 'Concluído': return { color: theme.mode === 'dark' ? '#4ade80' : '#2e7d32', label: 'Concluído' };
      case 'Agendado': return { color: theme.mode === 'dark' ? '#4ade80' : '#2e7d32', label: 'Agendado' };
      case 'Agendamento Liberado': return { color: theme.portal.primary, label: 'Agendar Agora' };
      case 'Pendente': return { color: '#f9c204', label: 'Em Análise' };
      case 'Recebida': return { color: theme.portal.primary, label: 'Recebida' };
      case 'Documentação Reenviada': return { color: theme.portal.primary, label: 'Doc. Enviada' };
      case 'Manifestação Atualizada': return { color: theme.portal.primary, label: 'Atualizada' };
      case 'Cancelado': return { color: '#dc2626', label: 'Cancelado' };
      default: return { color: '#a21caf', label: status || 'Aguardando' };
    }
  };

  const getIcon = (tipo) => {
    if (tipo?.includes('Procuradoria')) return 'gender-female';
    if (tipo?.includes('Balcão')) return 'card-account-details-outline';
    return 'message-text-outline';
  };

  const deleteRequest = async (item) => {
    if (!item?.id) return;
    setDeletingId(item.id);
    try {
      await deleteDoc(doc(firestore, item.originCollection || 'balcao-cidadao', item.id));
    } catch (error) {
      console.error('Erro ao excluir solicitação cancelada:', error);
      Alert.alert('Erro', 'Não foi possível excluir a solicitação. Por favor, tente novamente.');
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDeleteRequest = (item) => {
    Alert.alert(
      'Excluir solicitação',
      'Tem certeza que deseja excluir esta solicitação cancelada?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => deleteRequest(item) }
      ]
    );
  };

  const renderItem = ({ item }) => {
    const statusInfo = getStatusInfo(item.status);
    const timestamp = item.dataManifestacao || item.createdAt;
    const dateStr = timestamp ? new Date(timestamp).toLocaleString('pt-BR') : 'Recentemente';
    
    const titleDisplay = item.dadosManifestacao?.assunto || item.dadosSolicitacao?.assunto || item.tipo || 'Atendimento';
    const subTypeDisplay = item.dadosManifestacao?.tipoManifestacao || item.dadosSolicitacao?.tipoAtendimento || '';

    const handlePress = () => {
      let destination = 'BalcaoDetalhe';
      if (item.originCollection === 'ouvidoria') destination = 'OuvidoriaDetalhe';
      if (item.originCollection === 'procuradoria-mulher') destination = 'ProcuradoriaDetalhe';
      
      navigation.push(destination, { item });
    };

    return (
      <TouchableOpacity onPress={handlePress} activeOpacity={0.7}>
        <RequestCard statusColor={statusInfo.color}>
          <IconWrapper bgColor={statusInfo.color + '15'}>
            <MaterialCommunityIcons name={getIcon(subTypeDisplay || titleDisplay)} size={24} color={statusInfo.color} />
          </IconWrapper>
          <InfoSection>
            <RequestTitle numberOfLines={1}>{titleDisplay}</RequestTitle>
            {subTypeDisplay ? <Text style={{ fontSize: 12, color: theme.portal.muted, marginBottom: 2 }}>{subTypeDisplay}</Text> : null}
            <RequestDate>{dateStr}</RequestDate>
            <StatusTag bgColor={statusInfo.color + '20'}>
              <StatusText textColor={statusInfo.color}>{statusInfo.label}</StatusText>
            </StatusTag>
          </InfoSection>
          <Ionicons name="chevron-forward" size={20} color={theme.portal.subtle} />
        </RequestCard>
        {item.status === 'Agendamento Liberado' && (
          <View style={{ backgroundColor: theme.portal.card, borderColor: theme.portal.border, borderWidth: 1, borderRadius: 12, padding: 15, marginTop: -10, marginBottom: 15, marginHorizontal: 0, elevation: 1 }}>
             <Text style={{ fontSize: 14, fontWeight: 'bold', color: theme.portal.primary, marginBottom: 5 }}>Realizar Agendamento</Text>
             <Text style={{ fontSize: 12, color: theme.portal.muted }}>Sua documentação foi aprovada. Por favor, escolha um horário para o atendimento presencial.</Text>
             <AgendamentoInlineForm solicitacaoId={item.id} />
          </View>
        )}
        {item.status === 'Cancelado' && (
          <View style={{ backgroundColor: theme.portal.card, borderColor: theme.portal.border, borderWidth: 1, borderRadius: 12, padding: 15, marginTop: 10, marginBottom: 15, elevation: 1 }}>
            <TouchableOpacity
              onPress={() => confirmDeleteRequest(item)}
              disabled={deletingId === item.id}
              style={{
                backgroundColor: '#dc2626',
                padding: 12,
                borderRadius: 8,
                alignItems: 'center',
                opacity: deletingId === item.id ? 0.6 : 1
              }}
            >
              {deletingId === item.id ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '700' }}>Excluir Solicitação</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const filteredRequests = requests.filter((item) => {
    if (activeFilter === 'todos') return true;
    if (activeFilter === 'analise') return !['Concluído', 'Cancelado', 'Agendado', 'Agendamento Liberado'].includes(item.status);
    if (activeFilter === 'agendar') return item.status === 'Agendamento Liberado';
    return true;
  });

  return (
    <Container>
      <Header>
        <BackButton onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={theme.portal.primary} />
        </BackButton>
        <HeaderTitle>Meus Atendimentos</HeaderTitle>
        <HeaderSubtitle>Acompanhe solicitações, mensagens, documentos e agendamentos.</HeaderSubtitle>
      </Header>

      <ListContainer>
        <FilterRow>
          {[
            ['todos', 'Todos'],
            ['analise', 'Em Análise'],
            ['agendar', 'Agendar'],
          ].map(([key, label]) => (
            <FilterButton key={key} active={activeFilter === key} onPress={() => setActiveFilter(key)} activeOpacity={0.82}>
              <FilterGradient active={activeFilter === key}>
                <FilterText active={activeFilter === key}>{label}</FilterText>
              </FilterGradient>
            </FilterButton>
          ))}
        </FilterRow>
        {loading ? (
          <ActivityIndicator size="large" color={theme.portal.primary} />
        ) : (
          <FlatList
            data={filteredRequests}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 130 }}
            ListEmptyComponent={
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 50 }}>
                <Text style={{ color: theme.portal.muted }}>Nenhum atendimento encontrado.</Text>
              </View>
            }
          />
        )}
      </ListContainer>
    </Container>
  );
}
