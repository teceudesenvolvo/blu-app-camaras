import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import { doc, onSnapshot } from 'firebase/firestore';
import { useContext, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import styled from 'styled-components/native';

import { PortalBackground, PortalCard, PortalScreenHeader } from '../components/PortalScaffold';
import { AuthContext } from '../context/AuthContext';
import { firestore } from '../../services/firebaseConfig';

const Content = styled.ScrollView`flex: 1; padding: 16px 18px 28px;`;
const MapFrame = styled(PortalCard)`height: 320px; margin-bottom: 14px; overflow: hidden; padding: 0;`;
const StatusRow = styled.View`flex-direction: row; align-items: center; margin-bottom: 12px;`;
const StatusDot = styled.View`width: 9px; height: 9px; border-radius: 5px; background-color: ${({ active }) => active ? '#dc2626' : '#64748b'}; margin-right: 8px;`;
const StatusText = styled.Text`color: ${({ theme }) => theme.portal.text}; font-size: 14px; font-weight: 800;`;
const DetailCard = styled(PortalCard)`padding: 16px; margin-bottom: 14px;`;
const DetailTitle = styled.Text`color: ${({ theme }) => theme.portal.text}; font-size: 17px; font-weight: 900; margin-bottom: 8px;`;
const DetailText = styled.Text`color: ${({ theme }) => theme.portal.muted}; font-size: 14px; line-height: 21px; margin-top: 5px;`;
const Coordinates = styled.Text`color: ${({ theme }) => theme.portal.text}; font-size: 15px; font-weight: 800; text-align: center; margin-top: 12px;`;
const MapNote = styled.Text`color: ${({ theme }) => theme.portal.muted}; text-align: center; font-size: 13px; line-height: 19px; margin-top: 10px;`;

const asDate = value => value?.toDate ? value.toDate() : (value ? new Date(value) : null);
const formatDate = value => {
  const date = asDate(value);
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('pt-BR') : 'Aguardando atualização';
};

export default function PanicLocationScreen({ route, navigation }) {
  const { user } = useContext(AuthContext);
  const alertId = route.params?.alertId;
  const [sharedLocation, setSharedLocation] = useState(null);
  const [now, setNow] = useState(Date.now());
  const mapRef = useRef(null);
  const activeLocation = sharedLocation?.alertId === alertId ? sharedLocation : null;
  const latitude = activeLocation?.lat ?? route.params?.lat;
  const longitude = activeLocation?.lng ?? route.params?.lng;
  const expiresAt = asDate(activeLocation?.trackingUntil || route.params?.trackingUntil);
  const remaining = expiresAt ? Math.max(0, expiresAt.getTime() - now) : 0;
  const isLive = activeLocation?.trackingStatus === 'active' && remaining > 0;
  const hasCoordinates = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));
  const coordinate = hasCoordinates ? { latitude: Number(latitude), longitude: Number(longitude) } : null;

  useEffect(() => {
    if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return;
    mapRef.current?.setCameraPosition({
      coordinates: { latitude: Number(latitude), longitude: Number(longitude) },
      zoom: 16,
    });
  }, [latitude, longitude]);

  useEffect(() => {
    if (!user?.uid || !alertId) return undefined;
    return onSnapshot(doc(firestore, 'users', user.uid), snapshot => {
      const location = snapshot.data()?.activePanicAlert;
      if (location?.alertId === alertId) setSharedLocation(location);
      else if (location == null) setSharedLocation(current => current?.alertId === alertId ? { ...current, trackingStatus: 'completed' } : current);
    }, error => console.error('Falha ao acompanhar a localização compartilhada:', error));
  }, [alertId, user?.uid]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const remainingText = `${Math.floor(remaining / 3600000)}h ${Math.floor((remaining % 3600000) / 60000)}min`;

  return <PortalBackground>
    <PortalScreenHeader navigation={navigation} eyebrow="Contato de confiança" title="Localização compartilhada" subtitle={activeLocation?.victimName || route.params?.victimName || 'Alerta do botão do pânico'} />
    <Content showsVerticalScrollIndicator={false}>
      <MapFrame>
        {coordinate ? (Platform.OS === 'ios'
          ? <AppleMaps.View
            ref={mapRef}
            style={{ flex: 1 }}
            cameraPosition={{ coordinates: coordinate, zoom: 16 }}
            markers={[{ id: alertId, coordinates: coordinate, title: activeLocation?.victimName || route.params?.victimName || 'Localização compartilhada' }]}
          />
          : <GoogleMaps.View
            ref={mapRef}
            style={{ flex: 1 }}
            cameraPosition={{ coordinates: coordinate, zoom: 16 }}
            markers={[{ id: alertId, coordinates: coordinate, title: activeLocation?.victimName || route.params?.victimName || 'Localização compartilhada' }]}
            uiSettings={{ compassEnabled: true, zoomControlsEnabled: false }}
          />)
          : <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 22 }}>
            <MaterialCommunityIcons name="map-marker-off-outline" size={42} color="#64748b" />
            <Coordinates>Localização indisponível</Coordinates>
            <MapNote>Aguardando a primeira posição do celular.</MapNote>
          </View>}
      </MapFrame>
      <DetailCard>
        <StatusRow><StatusDot active={isLive} /><StatusText>{isLive ? 'Compartilhamento ao vivo' : activeLocation?.trackingStatus === 'completed' || remaining === 0 ? 'Compartilhamento encerrado' : 'Última posição disponível'}</StatusText></StatusRow>
        <DetailTitle>{activeLocation?.victimName || route.params?.victimName || 'Pedido de socorro'}</DetailTitle>
        <DetailText>{activeLocation?.address || route.params?.address || 'Aguardando endereço da localização.'}</DetailText>
        <DetailText>Última atualização: {formatDate(activeLocation?.locationUpdatedAt || route.params?.locationUpdatedAt)}</DetailText>
        {isLive ? <DetailText>Tempo restante: {remainingText}. O intervalo pode variar conforme o sinal e as limitações do celular.</DetailText> : <DetailText>Esta tela mostra a última posição recebida. O rastreamento em segundo plano não está ativo.</DetailText>}
      </DetailCard>
    </Content>
  </PortalBackground>;
}
