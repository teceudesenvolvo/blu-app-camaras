import chamberConfig from '../config';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { addDoc, collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';
import styled from 'styled-components/native';
import { firestore } from '../../services/firebaseConfig';
import {
  PortalBackground,
  PortalCard,
  PortalIconBadge,
  PortalScreenHeader,
} from '../components/PortalScaffold';
import { AuthContext } from '../context/AuthContext';
import { startPanicLocationTracking } from '../services/panicLocationTask';
import { portalGradients, portalTheme } from '../styles/portalTheme';

const flavorId = chamberConfig.flavorId;

const ContentContainer = styled.ScrollView`
  flex: 1;
  padding: 18px 20px;
`;

const PanicButton = styled.TouchableOpacity`
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 13px;
  shadow-color: #dc2626;
  shadow-offset: 0px 8px;
  shadow-opacity: 0.22;
  shadow-radius: 14px;
  elevation: 4;
`;

const PanicGradient = styled(LinearGradient).attrs({
  colors: ['#ef4444', '#dc2626', '#991b1b'],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
})`
  min-height: 54px;
  flex-direction: row;
  align-items: center;
  justify-content: center;
`;

const WomanButton = styled.TouchableOpacity`
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 20px;
`;

const WomanGradient = styled(LinearGradient).attrs({
  colors: portalGradients.woman,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
})`
  min-height: 52px;
  align-items: center;
  justify-content: center;
`;

const ButtonText = styled.Text`
  color: #fff;
  font-size: 15px;
  font-weight: 900;
  margin-left: ${props => props.withIcon ? '9px' : '0px'};
`;

const InfoTitle = styled.Text`
  font-size: 17px;
  font-weight: 900;
  color: #9d174d;
  margin-bottom: 10px;
`;

const InfoText = styled.Text`
  font-size: 14px;
  color: ${({ theme }) => theme.portal.muted};
  line-height: 21px;
`;

const HistoryCard = styled.TouchableOpacity`
  background-color: ${({ theme }) => theme.portal.card};
  border-radius: 12px;
  padding: 16px;
  margin-top: 18px;
  margin-bottom: 130px;
  flex-direction: row;
  align-items: center;
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
`;

const HistoryInfo = styled.View`
  flex: 1;
  margin-left: 12px;
`;

const HistoryTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 15px;
  font-weight: 900;
`;

const HistorySubtitle = styled.Text`
  margin-top: 3px;
  color: ${({ theme }) => theme.portal.muted};
  font-size: 12px;
`;

const FAB = styled.TouchableOpacity`
  position: absolute;
  right: 20px;
  bottom: 120px;
  width: 60px;
  height: 60px;
  border-radius: 30px;
  overflow: hidden;
  elevation: 5;
  shadow-color: #db2777;
  shadow-offset: 0px 8px;
  shadow-opacity: 0.26;
  shadow-radius: 14px;
`;

const FabGradient = styled(LinearGradient).attrs({
  colors: portalGradients.woman,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
})`
  flex: 1;
  justify-content: center;
  align-items: center;
`;

export default function ProcuradoriaScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const [panicLoading, setPanicLoading] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [locationConsent, setLocationConsent] = useState(false);

  useEffect(() => {
    if (!user?.uid) return undefined;

    return onSnapshot(
      doc(firestore, 'users', user.uid),
      (snapshot) => {
        setUserProfile(snapshot.exists() ? snapshot.data() : null);
      },
      (error) => {
        console.error('Erro ao carregar perfil para Procuradoria:', error);
      },
    );
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return undefined;
    return onSnapshot(
      doc(firestore, 'procuradoria-mulher-btn-panico', user.uid),
      snapshot => setLocationConsent(snapshot.exists() && snapshot.data().locationBackgroundConsent === true),
      error => console.error('Falha ao consultar o consentimento de localização:', error),
    );
  }, [user?.uid]);

  const userSex = String(userProfile?.sexo || userProfile?.gender || '').trim().toLowerCase();
  const canUsePanicButton = ['feminino', 'feminina', 'mulher', 'female'].includes(userSex);

  const handlePanic = async () => {
    Alert.alert(
      "CONFIRMAR ALERTA",
      locationConsent
        ? "O alerta enviará sua posição atual ao contato de confiança e, se a permissão “Sempre” estiver ativa, tentará atualizá-la em segundo plano por até 4 horas."
        : "O alerta enviará sua posição atual ao contato de confiança. Atualizações em segundo plano estão desativadas porque não há consentimento ativo.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "SIM, ENVIAR",
          onPress: async () => {
            setPanicLoading(true);
            try {
              let foregroundPermission = await Location.getForegroundPermissionsAsync();
              if (foregroundPermission.status !== 'granted') {
                foregroundPermission = await Location.requestForegroundPermissionsAsync();
              }
              if (foregroundPermission.status !== 'granted') {
                Alert.alert("Localização necessária", "Permita o acesso à localização para enviar o alerta de pânico.");
                return;
              }

              const backgroundPermission = locationConsent
                ? await Location.getBackgroundPermissionsAsync()
                : { status: 'denied' };

              const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
              let address = "Localização via GPS";

              try {
                const reverse = await Location.reverseGeocodeAsync({
                  latitude: location.coords.latitude,
                  longitude: location.coords.longitude,
                });
                if (reverse && reverse.length > 0) {
                  const item = reverse[0];
                  address = `${item.street}, ${item.name} - ${item.subregion}`;
                }
              } catch (e) {
                console.log('Erro reverse geocode', e);
              }

              const expiresAt = Date.now() + 4 * 60 * 60 * 1000;
              const alertRef = await addDoc(collection(firestore, 'panic-alerts'), {
                flavorId,
                userId: user.uid,
                lat: location.coords.latitude,
                lng: location.coords.longitude,
                address,
                timestamp: serverTimestamp(),
                locationUpdatedAt: serverTimestamp(),
                trackingUntil: new Date(expiresAt),
                locationBackgroundConsent: locationConsent,
                locationConsentVersion: locationConsent ? 'panic-location-v1' : null,
                trackingStatus: backgroundPermission.status === 'granted' ? 'active' : locationConsent ? 'permission_missing' : 'consent_missing',
              });

              if (backgroundPermission.status === 'granted') {
                try {
                  await startPanicLocationTracking(alertRef.id, expiresAt);
                  Alert.alert("ALERTA ENVIADO", "Sua localização foi enviada e será atualizada por até 4 horas enquanto o acesso “Sempre” estiver permitido e o sistema operacional mantiver o rastreamento ativo.");
                } catch (trackingError) {
                  console.error('Não foi possível iniciar o rastreamento do alerta:', trackingError);
                  await updateDoc(alertRef, { trackingStatus: 'interrupted' });
                  Alert.alert("ALERTA ENVIADO", "Sua localização atual foi enviada, mas não foi possível iniciar as atualizações em segundo plano. Verifique a permissão de localização “Sempre” nos Ajustes.");
                }
              } else {
                Alert.alert(
                  "ALERTA ENVIADO",
                  locationConsent
                    ? "Sua posição atual foi enviada. Para receber atualizações contínuas, confira se a permissão de localização “Sempre” está ativa nos Ajustes."
                    : "Sua posição atual foi enviada. Para ativar atualizações contínuas por até 4 horas, autorize o compartilhamento no cadastro do contato de confiança.",
                );
              }
            } catch (error) {
              console.error(error);
              Alert.alert("Erro", "Houve um problema ao acionar o pânico. Tente novamente.");
            } finally {
              setPanicLoading(false);
            }
          },
        },
      ],
    );
  };

  return (
    <PortalBackground>
      <PortalScreenHeader
        navigation={navigation}
        title="Procuradoria da Mulher"
        subtitle="Canal de orientação, denúncia e defesa dos direitos das mulheres."
      />

      <ContentContainer showsVerticalScrollIndicator={false}>
        {canUsePanicButton ? (
          <PanicButton activeOpacity={0.86} onPress={handlePanic} disabled={panicLoading}>
            <PanicGradient>
              {panicLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="shield-alert-outline" size={24} color="#fff" />
                  <ButtonText withIcon>Botão do Pânico</ButtonText>
                </>
              )}
            </PanicGradient>
          </PanicButton>
        ) : null}

        {canUsePanicButton ? (
          <WomanButton activeOpacity={0.86} onPress={() => navigation.navigate('ContatoConfianca')}>
            <WomanGradient>
              <ButtonText>Gerenciar Contato de Confiança</ButtonText>
            </WomanGradient>
          </WomanButton>
        ) : null}

        <PortalCard>
          <InfoTitle>O que é a Procuradoria da Mulher?</InfoTitle>
          <InfoText>
            A Procuradoria da Mulher é um órgão do Poder Legislativo que atua na defesa dos direitos das mulheres, combatendo a violência e a discriminação de gênero. Ela oferece acolhimento, orientação e encaminhamento para os serviços da rede de proteção.
          </InfoText>
        </PortalCard>

        <HistoryCard onPress={() => navigation.navigate('MeusAtendimentos', { source: 'procuradoria-mulher' })}>
          <PortalIconBadge>
            <MaterialCommunityIcons name="history" size={22} color={portalTheme.primary} />
          </PortalIconBadge>
          <HistoryInfo>
            <HistoryTitle>Meus Atendimentos</HistoryTitle>
            <HistorySubtitle>Ver histórico de solicitações</HistorySubtitle>
          </HistoryInfo>
          <MaterialCommunityIcons name="chevron-right" size={22} color={portalTheme.subtle} />
        </HistoryCard>
      </ContentContainer>

      <FAB activeOpacity={0.86} onPress={() => navigation.navigate('ProcuradoriaSolicitacao')}>
        <FabGradient>
          <MaterialCommunityIcons name="plus" size={30} color="#fff" />
        </FabGradient>
      </FAB>
    </PortalBackground>
  );
}
