import { MaterialCommunityIcons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import styled from 'styled-components/native';

import { PortalBackground, PortalCard, PortalScreenHeader } from '../components/PortalScaffold';
import { firestore } from '../../services/firebaseConfig';
import { useSystemControl } from '../context/SystemControlContext';

const WEEK = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const Content = styled.ScrollView`flex: 1;`;
const Inner = styled.View`padding: 18px 18px 32px;`;
const Tabs = styled.View`flex-direction: row; gap: 9px; margin-bottom: 16px;`;
const Tab = styled.TouchableOpacity`
  flex: 1; min-height: 44px; flex-direction: row; align-items: center; justify-content: center; gap: 7px;
  border-radius: 10px; border-width: 1px;
  border-color: ${({ active, theme }) => active ? theme.portal.primary : theme.portal.border};
  background-color: ${({ active, theme }) => active ? theme.portal.button : theme.portal.card};
`;
const TabText = styled.Text`font-size: 14px; font-weight: 800; color: ${({ active, theme }) => active ? theme.portal.buttonText : theme.portal.text};`;
const PlayerCard = styled(PortalCard)`padding: 20px; margin-bottom: 16px;`;
const Eyebrow = styled.Text`font-size: 11px; font-weight: 900; letter-spacing: 1px; color: ${({ theme }) => theme.portal.primary};`;
const Station = styled.Text`margin-top: 7px; font-size: 23px; line-height: 29px; font-weight: 900; color: ${({ theme }) => theme.portal.text};`;
const Song = styled.Text`margin-top: 13px; font-size: 18px; line-height: 24px; font-weight: 800; color: ${({ theme }) => theme.portal.text};`;
const Supporting = styled.Text`margin-top: 5px; font-size: 14px; line-height: 21px; color: ${({ theme }) => theme.portal.muted};`;
const LiveBadge = styled.View`
  align-self: flex-start; flex-direction: row; align-items: center; gap: 7px; padding: 7px 10px;
  border-radius: 20px; background-color: ${({ live }) => live ? '#fee2e2' : '#e2e8f0'};
`;
const LiveText = styled.Text`font-size: 11px; font-weight: 900; color: ${({ live }) => live ? '#b91c1c' : '#475569'};`;
const PlayButton = styled.TouchableOpacity`
  min-height: 54px; flex-direction: row; align-items: center; justify-content: center; gap: 9px;
  margin-top: 18px; border-radius: 12px; background-color: ${({ theme }) => theme.portal.button};
`;
const PlayText = styled.Text`font-size: 16px; font-weight: 900; color: #fff;`;
const SectionHeading = styled.Text`margin: 4px 0 12px; font-size: 19px; font-weight: 900; color: ${({ theme }) => theme.portal.text};`;
const ProgramCard = styled(PortalCard)`padding: 14px; margin-bottom: 10px;`;
const ProgramRow = styled.View`flex-direction: row; align-items: flex-start; gap: 12px;`;
const ProgramTime = styled.Text`min-width: 92px; font-size: 14px; font-weight: 900; color: ${({ theme }) => theme.portal.primary};`;
const ProgramTitle = styled.Text`font-size: 15px; font-weight: 800; color: ${({ theme }) => theme.portal.text};`;
const ProgramMeta = styled.Text`margin-top: 4px; font-size: 12px; line-height: 18px; color: ${({ theme }) => theme.portal.muted};`;
const Empty = styled(PortalCard)`padding: 18px; align-items: center;`;
const EmptyText = styled.Text`margin-top: 8px; font-size: 14px; line-height: 20px; text-align: center; color: ${({ theme }) => theme.portal.muted};`;

function currentProgram(schedule, date = new Date()) {
  const minute = date.getHours() * 60 + date.getMinutes();
  return schedule.find(item => {
    if (!Array.isArray(item.days) || !item.days.includes(date.getDay())) return false;
    const [startHour, startMinute] = String(item.start || '00:00').split(':').map(Number);
    const [endHour, endMinute] = String(item.end || '00:00').split(':').map(Number);
    const start = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;
    return end > start ? minute >= start && minute < end : minute >= start || minute < end;
  }) || null;
}

export default function RadioCamaraScreen({ navigation }) {
  const { settings } = useSystemControl();
  const [config, setConfig] = useState(null);
  const [nowPlaying, setNowPlaying] = useState(null);
  const [streamStatus, setStreamStatus] = useState('loading');
  const [activeTab, setActiveTab] = useState('live');
  const [clock, setClock] = useState(Date.now());
  const streamUrl = String(config?.streamUrl || '').trim();
  const player = useAudioPlayer(null, { updateInterval: 1000, keepAudioSessionActive: true });
  const playerStatus = useAudioPlayerStatus(player);
  const schedule = useMemo(() => [...(config?.schedule || [])].sort((a, b) => (a.start || '').localeCompare(b.start || '')), [config]);
  const program = currentProgram(schedule, new Date(clock));
  const song = nowPlaying?.now_playing?.song || nowPlaying?.song || {};
  const isLive = Boolean(nowPlaying?.live?.is_live || nowPlaying?.is_live);

  useEffect(() => onSnapshot(doc(firestore, 'radio-config', 'portal'), snapshot => {
    setConfig(snapshot.exists() ? snapshot.data() : {});
  }, error => {
    console.error('Falha ao carregar a configuração da Rádio Câmara:', error);
    setConfig({});
  }), []);

  useEffect(() => {
    if (!streamUrl) {
      player.pause();
      player.replace(null);
      return;
    }
    player.replace(streamUrl);
  }, [player, streamUrl]);

  useEffect(() => {
    if (!config?.azuracastBaseUrl || !config?.stationId) {
      setStreamStatus(streamUrl ? 'configured' : 'not-configured');
      return undefined;
    }
    let active = true;
    const refresh = async () => {
      try {
        const base = String(config.azuracastBaseUrl).trim().replace(/\/+$/, '');
        const response = await fetch(`${base}/api/nowplaying/${encodeURIComponent(config.stationId)}`);
        if (!response.ok) throw new Error(`AzuraCast respondeu ${response.status}`);
        const data = await response.json();
        if (active) {
          setNowPlaying(data);
          setStreamStatus('online');
        }
      } catch (error) {
        console.warn('Não foi possível consultar o status da Rádio Câmara:', error.message);
        if (active) setStreamStatus('offline');
      }
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [config?.azuracastBaseUrl, config?.stationId, streamUrl]);

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const togglePlayback = async () => {
    if (!streamUrl) return;
    try {
      await setAudioModeAsync({ shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
      if (playerStatus.playing) player.pause();
      else player.play();
    } catch (error) {
      console.error('Não foi possível reproduzir a Rádio Câmara:', error);
    }
  };

  const stationName = config?.stationName || settings?.tenant?.shortName || settings?.tenant?.name || 'Rádio Câmara';
  const statusLabel = isLive ? 'AO VIVO' : streamStatus === 'online' ? 'NO AR' : streamStatus === 'loading' ? 'CONECTANDO' : streamStatus === 'offline' ? 'SINAL INDISPONÍVEL' : streamStatus === 'not-configured' ? 'STREAM NÃO CONFIGURADO' : 'TRANSMISSÃO PRONTA';

  return <PortalBackground>
    <PortalScreenHeader navigation={navigation} eyebrow="Comunicação institucional" title="Rádio Câmara" subtitle="Acompanhe a transmissão e a programação da emissora." />
    <Content showsVerticalScrollIndicator={false}>
      <Inner>
        <Tabs>
          <Tab active={activeTab === 'live'} onPress={() => setActiveTab('live')} accessibilityRole="tab" accessibilityState={{ selected: activeTab === 'live' }}><MaterialCommunityIcons name="play-circle-outline" size={18} color={activeTab === 'live' ? '#fff' : settings?.design?.primaryColor || '#025AA1'} /><TabText active={activeTab === 'live'}>Ao vivo</TabText></Tab>
          <Tab active={activeTab === 'schedule'} onPress={() => setActiveTab('schedule')} accessibilityRole="tab" accessibilityState={{ selected: activeTab === 'schedule' }}><MaterialCommunityIcons name="calendar-clock-outline" size={18} color={activeTab === 'schedule' ? '#fff' : settings?.design?.primaryColor || '#025AA1'} /><TabText active={activeTab === 'schedule'}>Programação</TabText></Tab>
        </Tabs>

        {activeTab === 'live' ? <PlayerCard>
          <LiveBadge live={isLive}><MaterialCommunityIcons name={isLive ? 'access-point' : 'radio'} size={15} color={isLive ? '#b91c1c' : '#475569'} /><LiveText live={isLive}>{statusLabel}</LiveText></LiveBadge>
          <Eyebrow style={{ marginTop: 17 }}>TRANSMISSÃO OFICIAL</Eyebrow>
          <Station>{stationName}</Station>
          <Song>{song.title || (isLive ? 'Transmissão ao vivo' : program?.title || 'Programação da Câmara')}</Song>
          <Supporting>{song.artist || (isLive ? 'Áudio da transmissão oficial' : program?.presenter || 'Ouça a programação institucional da Câmara.')}</Supporting>
          {program ? <Supporting>Programa previsto agora: {program.title}</Supporting> : null}
          <PlayButton onPress={togglePlayback} disabled={!streamUrl} activeOpacity={0.82} accessibilityRole="button" accessibilityLabel={playerStatus.playing ? 'Pausar transmissão' : 'Ouvir transmissão'} style={!streamUrl ? { opacity: 0.55 } : null}>
            {playerStatus.isBuffering ? <ActivityIndicator color="#fff" /> : <MaterialCommunityIcons name={playerStatus.playing ? 'pause' : 'play'} size={23} color="#fff" />}
            <PlayText>{playerStatus.isBuffering ? 'Conectando...' : playerStatus.playing ? 'Pausar transmissão' : 'Ouvir agora'}</PlayText>
          </PlayButton>
          {playerStatus.error ? <Supporting style={{ color: '#b91c1c' }}>Não foi possível iniciar o áudio. Verifique sua conexão e tente novamente.</Supporting> : null}
          {!streamUrl ? <Supporting>O endereço da transmissão ainda não foi configurado no Controle do Sistema da Câmara.</Supporting> : null}
        </PlayerCard> : <View>
          <SectionHeading>Programação semanal</SectionHeading>
          {schedule.length ? schedule.map((item, index) => <ProgramCard key={item.id || `${item.start}-${index}`}>
            <ProgramRow>
              <ProgramTime>{item.start || '--:--'} às {item.end || '--:--'}</ProgramTime>
              <View style={{ flex: 1 }}>
                <ProgramTitle>{item.title || 'Programa'}</ProgramTitle>
                <ProgramMeta>{item.presenter || 'Rádio da Câmara'} · {(item.days || []).slice().sort((a, b) => a - b).map(day => WEEK[day]?.slice(0, 3)).filter(Boolean).join(' · ') || 'Todos os dias'}</ProgramMeta>
              </View>
            </ProgramRow>
          </ProgramCard>) : <Empty><MaterialCommunityIcons name="calendar-blank-outline" size={28} color={settings?.design?.primaryColor || '#025AA1'} /><EmptyText>A programação será divulgada em breve.</EmptyText></Empty>}
        </View>}
      </Inner>
    </Content>
  </PortalBackground>;
}
