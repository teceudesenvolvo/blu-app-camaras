import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import styled from 'styled-components/native';

import { PortalBackground, PortalCard, PortalScreenHeader } from '../components/PortalScaffold';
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

export default function PanicLocationScreen({ route, navigation }) {
  const alertId = route.params?.alertId;
  const mapRef = useRef(null);
  const latitude = route.params?.lat;
  const longitude = route.params?.lng;
  const hasCoordinates = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));
  const coordinate = hasCoordinates ? { latitude: Number(latitude), longitude: Number(longitude) } : null;

  useEffect(() => {
    if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return;
    mapRef.current?.setCameraPosition({
      coordinates: { latitude: Number(latitude), longitude: Number(longitude) },
      zoom: 16,
    });
  }, [latitude, longitude]);

  return <PortalBackground>
    <PortalScreenHeader navigation={navigation} eyebrow="Contato de confiança" title="Localização do alerta" subtitle={route.params?.victimName || 'Alerta do botão do pânico'} />
    <Content showsVerticalScrollIndicator={false}>
      <MapFrame>
        {coordinate ? (Platform.OS === 'ios'
          ? <AppleMaps.View
            ref={mapRef}
            style={{ flex: 1 }}
            cameraPosition={{ coordinates: coordinate, zoom: 16 }}
            markers={[{ id: alertId || 'panic-alert', coordinates: coordinate, title: route.params?.victimName || 'Localização enviada' }]}
          />
          : <GoogleMaps.View
            ref={mapRef}
            style={{ flex: 1 }}
            cameraPosition={{ coordinates: coordinate, zoom: 16 }}
            markers={[{ id: alertId || 'panic-alert', coordinates: coordinate, title: route.params?.victimName || 'Localização enviada' }]}
            uiSettings={{ compassEnabled: true, zoomControlsEnabled: false }}
          />)
          : <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 22 }}>
            <MaterialCommunityIcons name="map-marker-off-outline" size={42} color="#64748b" />
            <Coordinates>Localização indisponível</Coordinates>
            <MapNote>A notificação não contém coordenadas para exibir.</MapNote>
          </View>}
      </MapFrame>
      <DetailCard>
        <StatusRow><StatusDot active={false} /><StatusText>Posição enviada no acionamento</StatusText></StatusRow>
        <DetailTitle>{route.params?.victimName || 'Pedido de socorro'}</DetailTitle>
        <DetailText>{route.params?.address || 'Endereço não informado.'}</DetailText>
        <DetailText>Esta tela mostra a localização registrada quando o alerta foi acionado. O aplicativo não acompanha deslocamentos depois do envio.</DetailText>
      </DetailCard>
    </Content>
  </PortalBackground>;
}
