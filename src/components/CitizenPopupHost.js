import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Pressable } from 'react-native';
import styled, { useTheme } from 'styled-components/native';

import { useMobileModules } from '../context/MobileModulesContext';
import { moduleForScreen } from '../config/mobileModules';

const Overlay = styled.View`flex: 1; justify-content: center; padding: 24px; background-color: rgba(5, 18, 33, 0.68);`;
const PopupCard = styled.View`max-height: 88%; overflow: hidden; border-radius: 18px; background-color: ${({ theme }) => theme.portal.card}; border-width: 1px; border-color: ${({ theme }) => theme.portal.border};`;
const Cover = styled(Image)`width: 100%; height: 210px; background-color: ${({ theme }) => theme.portal.pageAlt};`;
const CloseRow = styled.View`flex-direction: row; justify-content: flex-end; margin-bottom: 8px;`;
const CloseButton = styled(Pressable)`width: 38px; height: 38px; align-items: center; justify-content: center; border-radius: 19px; background-color: ${({ theme }) => theme.portal.pageAlt}; border-width: 1px; border-color: ${({ theme }) => theme.portal.border};`;
const Copy = styled.ScrollView`flex-shrink: 1; padding: 22px;`;
const Eyebrow = styled.Text`font-size: 11px; font-weight: 900; letter-spacing: 0.6px; text-transform: uppercase; color: ${({ theme }) => theme.portal.primary};`;
const Title = styled.Text`margin-top: 6px; font-size: 22px; line-height: 29px; font-weight: 900; color: ${({ theme }) => theme.portal.text};`;
const Message = styled.Text`margin-top: 10px; font-size: 15px; line-height: 23px; color: ${({ theme }) => theme.portal.muted};`;
const Action = styled(Pressable)`min-height: 48px; justify-content: center; align-items: center; margin-top: 18px; padding: 12px 16px; border-radius: 10px; background-color: ${({ theme }) => theme.portal.button};`;
const ActionText = styled.Text`font-size: 14px; font-weight: 900; color: ${({ theme }) => theme.portal.buttonText}; text-align: center;`;
const Dismiss = styled(Pressable)`min-height: 48px; justify-content: center; align-items: center; margin-top: 18px; padding: 12px 16px; border-radius: 10px; background-color: ${({ theme }) => theme.portal.button};`;
const DismissText = styled.Text`font-size: 14px; font-weight: 900; color: ${({ theme }) => theme.portal.buttonText}; text-align: center;`;

const routeForPopupUrl = value => {
  const path = String(value || '').trim().split(/[?#]/)[0].replace(/\/$/, '').toLowerCase();
  const routes = {
    '/': { name: 'MainTabs', params: { screen: 'Inicio' } },
    '/inicio': { name: 'MainTabs', params: { screen: 'Inicio' } },
    '/dashboard': { name: 'MainTabs', params: { screen: 'Inicio' } },
    '/balcao': { name: 'BalcaoCidadao' }, '/noticias': { name: 'Noticias' }, '/radio': { name: 'RadioCamara' },
    '/tv-camara': { name: 'TvCamara' }, '/ouvidoria': { name: 'OuvidoriaMunicipal' }, '/esic': { name: 'Esic' },
    '/procuradoria': { name: 'Procuradoria' }, '/procon': { name: 'Procon' }, '/microempreendedor': { name: 'Microempreendedor' },
    '/vereadores': { name: 'Vereadores' }, '/escola-parlamento': { name: 'EscolaParlamento' }, '/protocolo': { name: 'Protocolo' },
    '/juridico': { name: 'AtendimentoJuridico' }, '/atendimento-juridico': { name: 'AtendimentoJuridico' },
    '/gabinete-vereador': { name: 'GabineteVereador' }, '/agenda-vereadores': { name: 'GabineteVereador' },
    '/avaliacoes': { name: 'Avaliacoes' }, '/minhas-solicitacoes': { name: 'MeusAtendimentos' },
    '/mensagens': { name: 'MainTabs', params: { screen: 'Mensagens' } },
  };
  return routes[path] || null;
};

const dateValue = value => {
  if (value?.toDate) return value.toDate().getTime();
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
};

const getLeafRoute = state => {
  let route = state?.routes?.[state.index || 0] || null;
  while (route?.state?.routes?.length) route = route.state.routes[route.state.index || 0];
  return route;
};

export default function CitizenPopupHost({ navigation }) {
  const theme = useTheme();
  const { loading, settings } = useMobileModules();
  const [route, setRoute] = useState(() => getLeafRoute(navigation.getRootState?.()));
  const [popup, setPopup] = useState(null);
  const [dismissTick, setDismissTick] = useState(0);
  const [scheduleTick, setScheduleTick] = useState(0);
  const dismissedAlways = useRef(new Set());
  const previousRoute = useRef('');

  useEffect(() => {
    const updateRoute = () => setRoute(getLeafRoute(navigation.getRootState?.()));
    updateRoute();
    const unsubscribe = navigation.addListener('state', updateRoute);
    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    const timer = setInterval(() => setScheduleTick(value => value + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const routeKey = route?.key || route?.name || '';
  const routeModule = moduleForScreen(route?.name, route?.params) || '';

  useEffect(() => {
    if (previousRoute.current !== routeKey) {
      dismissedAlways.current = new Set();
      previousRoute.current = routeKey;
    }
  }, [routeKey]);

  useEffect(() => {
    let cancelled = false;
    setPopup(null);
    if (loading || route?.name === 'AdminPopups') return undefined;
    const now = Date.now();
    const candidates = (Array.isArray(settings?.popups) ? settings.popups : []).filter(item => {
      if (item.active === false) return false;
      const start = dateValue(item.startAt);
      const end = item.endAt ? dateValue(item.endAt) : Infinity;
      const target = item.targetModuleId || 'all';
      return (!start || now >= start) && now <= end && (target === 'all' || target === routeModule);
    });
    const selectPopup = async () => {
      for (const item of candidates) {
        const frequency = item.frequency || 'once';
        const storageKey = frequency === 'first_access'
          ? `system-popups-first-access-${item.targetModuleId || 'all'}`
          : `system-popup-once-${item.id}`;
        if (frequency === 'always') {
          if (!dismissedAlways.current.has(`${item.id}:${routeKey}`)) {
            if (!cancelled) setPopup(item);
            return;
          }
        } else if (await AsyncStorage.getItem(storageKey) !== 'shown') {
          if (!cancelled) setPopup(item);
          return;
        }
      }
    };
    selectPopup().catch(error => console.warn('Não foi possível verificar os avisos publicados:', error));
    return () => { cancelled = true; };
  }, [loading, settings, route?.name, routeKey, routeModule, dismissTick, scheduleTick]);

  const closePopup = async () => {
    if (!popup) return;
    const frequency = popup.frequency || 'once';
    try {
      if (frequency === 'once') await AsyncStorage.setItem(`system-popup-once-${popup.id}`, 'shown');
      if (frequency === 'first_access') await AsyncStorage.setItem(`system-popups-first-access-${popup.targetModuleId || 'all'}`, 'shown');
    } catch (error) {
      console.warn('Não foi possível salvar a frequência do pop-up:', error);
    }
    if (frequency === 'always') dismissedAlways.current.add(`${popup.id}:${routeKey}`);
    setPopup(null);
    setDismissTick(value => value + 1);
  };

  const pressAction = async () => {
    const target = String(popup?.buttonUrl || '').trim();
    await closePopup();
    const screen = routeForPopupUrl(target);
    if (screen) {
      navigation.navigate(screen.name, screen.params);
      return;
    }
    if (/^https?:\/\//i.test(target)) {
      try { await Linking.openURL(target); } catch (error) { console.warn('Não foi possível abrir o link do pop-up:', error); }
    }
  };

  return <Modal visible={Boolean(popup)} transparent animationType="fade" onRequestClose={closePopup} statusBarTranslucent>
    <Overlay>
      <PopupCard>
        {popup?.imageUrl ? <Cover source={{ uri: popup.imageUrl }} contentFit="cover" accessibilityLabel={popup.imageAlt || popup.title || 'Imagem do aviso'} /> : null}
        <Copy showsVerticalScrollIndicator={false}>
          <CloseRow>
            <CloseButton onPress={closePopup} accessibilityRole="button" accessibilityLabel="Fechar aviso"><MaterialCommunityIcons name="close" size={22} color={theme.portal.text} /></CloseButton>
          </CloseRow>
          {popup?.eyebrow ? <Eyebrow>{popup.eyebrow}</Eyebrow> : null}
          <Title>{popup?.title || 'Aviso'}</Title>
          {popup?.message ? <Message>{popup.message}</Message> : null}
          {popup?.buttonUrl ? <Action onPress={pressAction} accessibilityRole="button"><ActionText>{popup.buttonLabel || 'Saiba mais'}</ActionText></Action> : null}
          <Dismiss onPress={closePopup} accessibilityRole="button"><DismissText>{popup?.dismissLabel || 'Entendi'}</DismissText></Dismiss>
        </Copy>
      </PopupCard>
    </Overlay>
  </Modal>;
}
