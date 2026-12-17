import chamberConfig from '../config';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Dimensions } from 'react-native';
import styled from 'styled-components/native';
import {
  PortalBackground,
  PortalCard,
  PortalScreenHeader,
} from '../components/PortalScaffold';
import { portalGradients, portalTheme } from '../styles/portalTheme';
import { useSystemControl } from '../context/SystemControlContext';
import { fetchExternalTargetRecords } from '../utils/externalApiAdapter';
import {
  buildTvPlayerUrl as buildPlayerUrl,
  fetchEndpointTvVideos,
  fetchManualTvVideos,
  formatTvVideoDate as formatVideoDate,
  getTvEmbedIdentity,
  mergeTvVideos,
} from '../services/tvCamara';

const { width } = Dimensions.get('window');
const playerWidth = width - 36;
const playerHeight = Math.round(playerWidth * 9 / 16);

const Content = styled.ScrollView`
  flex: 1;
`;

const Inner = styled.View`
  padding: 18px 18px 120px;
`;

const PlayerCard = styled(PortalCard)`
  padding: 0;
  overflow: hidden;
  border-radius: 16px;
`;

const PlayerArea = styled.View`
  height: ${playerHeight}px;
  background-color: #030712;
`;

const LoadingBox = styled.View`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  align-items: center;
  justify-content: center;
  background-color: #030712;
  z-index: 2;
`;

const LoadingText = styled.Text`
  margin-top: 12px;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
`;

const ErrorBox = styled.View`
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 28px;
  background-color: ${({ theme }) => theme.portal.page};
`;

const ErrorTitle = styled.Text`
  margin-top: 12px;
  font-size: 18px;
  font-weight: 900;
  color: ${({ theme }) => theme.portal.text};
  text-align: center;
`;

const ErrorText = styled.Text`
  margin-top: 8px;
  font-size: 14px;
  line-height: 21px;
  color: ${({ theme }) => theme.portal.muted};
  text-align: center;
`;

const NowCard = styled(PortalCard)`
  margin-top: 14px;
`;

const NowRow = styled.View`
  flex-direction: row;
  align-items: center;
`;

const NowIcon = styled(LinearGradient).attrs(({ theme }) => ({
  colors: theme.gradients?.primary || portalGradients.primary,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
}))`
  width: 46px;
  height: 46px;
  border-radius: 23px;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
`;

const NowTextGroup = styled.View`
  flex: 1;
`;

const Eyebrow = styled.Text`
  color: ${({ theme }) => theme.portal.primary};
  font-size: 12px;
  font-weight: 900;
  text-transform: uppercase;
`;

const NowTitle = styled.Text`
  margin-top: 4px;
  color: ${({ theme }) => theme.portal.text};
  font-size: 18px;
  line-height: 23px;
  font-weight: 900;
`;

const PillRow = styled.View`
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 14px;
`;

const Pill = styled.View`
  flex-direction: row;
  align-items: center;
  padding: 8px 10px;
  border-radius: 999px;
  background-color: rgba(2, 90, 161, 0.08);
  margin-right: 8px;
  margin-bottom: 8px;
`;

const PillText = styled.Text`
  margin-left: 6px;
  color: ${({ theme }) => theme.portal.primary};
  font-size: 12px;
  font-weight: 800;
`;

const SectionTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 19px;
  font-weight: 900;
  margin: 22px 0 12px;
`;

const VideoCard = styled.TouchableOpacity`
  flex-direction: row;
  min-height: 94px;
  border-radius: 14px;
  margin-bottom: 12px;
  overflow: hidden;
  background-color: ${({ theme }) => theme.portal.card};
  border-width: 1px;
  border-color: ${props => props.selected ? portalTheme.primary : portalTheme.border};
  shadow-color: #0f172a;
  shadow-offset: 0px 8px;
  shadow-opacity: 0.06;
  shadow-radius: 16px;
  elevation: 2;
`;

const ThumbnailBox = styled.View`
  width: 142px;
  aspect-ratio: 1.7777777778;
  background-color: #e2e8f0;
`;

const ThumbnailImage = styled.Image`
  width: 100%;
  height: 100%;
`;

const ThumbnailFallback = styled.View`
  flex: 1;
  align-items: center;
  justify-content: center;
  background-color: #e2e8f0;
`;

const VideoInfo = styled.View`
  flex: 1;
  padding: 11px 12px;
  justify-content: space-between;
`;

const VideoTitle = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 14px;
  line-height: 18px;
  font-weight: 800;
`;

const VideoMeta = styled.Text`
  color: ${props => props.selected ? portalTheme.primary : portalTheme.muted};
  font-size: 12px;
  font-weight: 800;
`;

const EmptyBox = styled(PortalCard)`
  align-items: center;
  justify-content: center;
  padding: 24px;
`;

function getWebViewComponent() {
  try {
    return require('react-native-webview').default;
  } catch (error) {
    console.warn('react-native-webview ainda nao esta registrado no binario nativo.', error);
    return null;
  }
}

export default function TvCamaraScreen({ navigation, route }) {
  const { settings } = useSystemControl();
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [videosLoading, setVideosLoading] = useState(true);
  const [videosError, setVideosError] = useState(false);
  const [videos, setVideos] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const embedIdentity = useMemo(
    () => getTvEmbedIdentity(settings?.tenant?.website, chamberConfig.firebase.authDomain),
    [settings?.tenant?.website],
  );
  const playerUrl = useMemo(() => buildPlayerUrl(selectedVideo?.videoId, {
    origin: embedIdentity.origin,
    widgetReferrer: embedIdentity.referrer,
  }), [embedIdentity, selectedVideo?.videoId]);
  const WebView = useMemo(getWebViewComponent, []);
  const cannotLoadNativeWebView = !WebView;
  const requestedVideoId = route?.params?.videoId;
  const videosEndpoint = settings?.integrations?.youtubeApiUrl || chamberConfig.videosEndpoint;

  useEffect(() => {
    let mounted = true;

    const fetchVideos = async () => {
      try {
        setVideosLoading(true);
        setVideosError(false);

        const [endpointResult, manualResult, externalResult] = await Promise.allSettled([
          fetchEndpointTvVideos(videosEndpoint),
          fetchManualTvVideos(),
          fetchExternalTargetRecords(settings.externalApis, 'tv-camara-playlist'),
        ]);
        if (endpointResult.status === 'rejected' && manualResult.status === 'rejected') {
          throw endpointResult.reason;
        }
        const endpointVideos = endpointResult.status === 'fulfilled' ? endpointResult.value.videos : [];
        const manualVideos = manualResult.status === 'fulfilled' ? manualResult.value : [];
        const externalVideos = externalResult.status === 'fulfilled' ? (externalResult.value || []).map((video, index) => {
          const rawId = String(video.videoId || video.youtubeUrl || video.url || video.link || '');
          const videoId = /^[a-zA-Z0-9_-]{11}$/.test(rawId) ? rawId : rawId.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/)?.[1] || '';
          return { ...video, id: video.id || `external-${index}`, videoId, title: video.title || video.titulo || 'Vídeo da Câmara', description: video.description || video.descricao || '', publishedAt: video.publishedAt || video.createdAt || null };
        }).filter(video => video.videoId && video.active !== false && video.ativo !== false) : [];
        const orderedVideos = mergeTvVideos(manualVideos, endpointVideos, externalVideos);

        if (!mounted) return;

        const initialVideo =
          orderedVideos.find((video) => video.videoId === requestedVideoId) ||
          orderedVideos[0] ||
          null;

        setVideos(orderedVideos);
        setSelectedVideo(initialVideo);
        setHasError(false);
      } catch (error) {
        console.error('Falha ao carregar videos da TV Camara:', error);

        if (mounted) {
          setVideosError(true);
        }
      } finally {
        if (mounted) {
          setVideosLoading(false);
        }
      }
    };

    fetchVideos();

    return () => {
      mounted = false;
    };
  }, [requestedVideoId, videosEndpoint, settings.externalApis]);

  const handleSelectVideo = (video) => {
    setLoading(true);
    setHasError(false);
    setSelectedVideo(video);
  };

  return (
    <PortalBackground>
      <PortalScreenHeader
        navigation={navigation}
        title="TV Câmara"
        subtitle="Assista aos vídeos oficiais sem sair do aplicativo."
      />

      <Content showsVerticalScrollIndicator={false}>
        <Inner>
          <PlayerCard>
            <PlayerArea>
              {hasError || cannotLoadNativeWebView || !selectedVideo ? (
                <ErrorBox>
                  {videosLoading ? (
                    <ActivityIndicator color={portalTheme.primary} size="large" />
                  ) : (
                    <MaterialCommunityIcons name="alert-circle-outline" size={42} color={portalTheme.primary} />
                  )}
                  <ErrorTitle>{videosLoading ? 'Carregando TV Câmara' : 'Não foi possível carregar o player'}</ErrorTitle>
                  <ErrorText>
                    {cannotLoadNativeWebView
                      ? 'O player interno precisa que o app seja recompilado com o módulo nativo de vídeo.'
                      : !selectedVideo && !videosLoading
                        ? 'Nenhum vídeo foi encontrado para iniciar a reprodução.'
                        : 'Verifique sua conexão e tente novamente em alguns instantes.'}
                  </ErrorText>
                </ErrorBox>
              ) : (
                <>
                  <WebView
                    key={selectedVideo?.videoId}
                    source={{ uri: playerUrl, headers: { Referer: embedIdentity.referrer } }}
                    style={{ flex: 1, backgroundColor: '#0f172a' }}
                    javaScriptEnabled
                    domStorageEnabled
                    allowsProtectedMedia
                    allowsFullscreenVideo
                    allowsInlineMediaPlayback
                    allowsPictureInPictureMediaPlayback
                    mediaPlaybackRequiresUserAction={false}
                    mixedContentMode="compatibility"
                    originWhitelist={['https://*', 'http://*']}
                    thirdPartyCookiesEnabled
                    sharedCookiesEnabled
                    setSupportMultipleWindows={false}
                    allowsLinkPreview={false}
                    onLoadStart={() => setLoading(true)}
                    onLoadEnd={() => setLoading(false)}
                    onError={(event) => {
                      console.warn('Erro do WebView no player YouTube:', event.nativeEvent?.description, event.nativeEvent?.url);
                      setLoading(false);
                      setHasError(true);
                    }}
                    onHttpError={(event) => {
                      console.warn('HTTP interno do player YouTube:', event.nativeEvent?.statusCode, event.nativeEvent?.url);
                    }}
                  />

                  {loading && (
                    <LoadingBox>
                      <ActivityIndicator color={portalTheme.secondary} size="large" />
                      <LoadingText>Carregando TV Câmara...</LoadingText>
                    </LoadingBox>
                  )}
                </>
              )}
            </PlayerArea>
          </PlayerCard>

          <NowCard>
            <NowRow>
              <NowIcon>
                <MaterialCommunityIcons name="play" size={24} color="#fff" />
              </NowIcon>
              <NowTextGroup>
                <Eyebrow>Reproduzindo agora</Eyebrow>
                <NowTitle numberOfLines={3}>{selectedVideo?.title || 'Últimos vídeos do canal'}</NowTitle>
              </NowTextGroup>
            </NowRow>

            <PillRow>
              <Pill>
                <MaterialCommunityIcons name="cellphone-play" size={16} color={portalTheme.primary} />
                <PillText>Player interno</PillText>
              </Pill>
              <Pill>
                <MaterialCommunityIcons name="picture-in-picture-bottom-right" size={16} color={portalTheme.primary} />
                <PillText>Picture in Picture</PillText>
              </Pill>
            </PillRow>
          </NowCard>

          <SectionTitle>Todos os vídeos</SectionTitle>
          {videosLoading ? (
            <EmptyBox>
              <ActivityIndicator color={portalTheme.primary} />
              <ErrorText>Carregando vídeos...</ErrorText>
            </EmptyBox>
          ) : videosError ? (
            <EmptyBox>
              <MaterialCommunityIcons name="alert-circle-outline" size={34} color={portalTheme.primary} />
              <ErrorText>Não foi possível carregar a lista de vídeos agora.</ErrorText>
            </EmptyBox>
          ) : videos.length === 0 ? (
            <EmptyBox>
              <MaterialCommunityIcons name="playlist-remove" size={34} color={portalTheme.primary} />
              <ErrorText>Nenhum vídeo encontrado na playlist.</ErrorText>
            </EmptyBox>
          ) : (
            videos.map((video, index) => {
              const selected = selectedVideo?.videoId === video.videoId;

              return (
                <VideoCard
                  key={`${video.videoId}-${index}`}
                  selected={selected}
                  activeOpacity={0.78}
                  onPress={() => handleSelectVideo(video)}
                >
                  <ThumbnailBox>
                    {video.thumbnailUrl ? (
                      <ThumbnailImage source={{ uri: video.thumbnailUrl }} resizeMode="cover" />
                    ) : (
                      <ThumbnailFallback>
                        <MaterialCommunityIcons name="play-circle-outline" size={34} color={portalTheme.muted} />
                      </ThumbnailFallback>
                    )}
                  </ThumbnailBox>
                  <VideoInfo>
                    <VideoTitle numberOfLines={3}>{video.title}</VideoTitle>
                    <VideoMeta selected={selected}>
                      {selected ? 'Reproduzindo agora' : `${formatVideoDate(video.publishedAt)} • Toque para assistir`}
                    </VideoMeta>
                  </VideoInfo>
                </VideoCard>
              );
            })
          )}
        </Inner>
      </Content>
    </PortalBackground>
  );
}
