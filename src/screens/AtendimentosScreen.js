import { Ionicons } from '@expo/vector-icons';
import styled from 'styled-components/native';
import {
  PortalBackground,
  PortalIconBadge,
  PortalScreenHeader,
} from '../components/PortalScaffold';
import { portalTheme } from '../styles/portalTheme';
import { useMobileModules } from '../context/MobileModulesContext';
import { ADMIN_SERVICE_MODULES, isSystemRootEmail, routeForModule } from '../config/mobileModules';

const Content = styled.ScrollView`
  flex: 1;
`;

const Inner = styled.View`
  padding: 18px 20px 120px;
`;

const ListLabel = styled.Text`
  font-size: 14px;
  color: ${({ theme }) => theme.portal.muted};
  margin-bottom: 12px;
  line-height: 20px;
`;

const ServiceItem = styled.TouchableOpacity`
  flex-direction: row;
  align-items: center;
  background-color: ${({ theme }) => theme.portal.card};
  padding: 16px;
  border-radius: 12px;
  margin-bottom: 12px;
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
`;

const ServiceInfo = styled.View`
  flex: 1;
  margin-left: 12px;
`;

const ServiceText = styled.Text`
  font-size: 15px;
  font-weight: 900;
  color: ${({ theme }) => theme.portal.strongText || theme.portal.text};
`;

const ServiceDesc = styled.Text`
  margin-top: 3px;
  font-size: 12px;
  color: ${({ theme }) => theme.portal.muted};
`;

const SERVICES = [
  { module: 'legislativo', screen: 'Legislativo', icon: 'scale-outline', title: 'Gestão Legislativa', description: 'Matérias, sessões e tramitação legislativa.' },
  { module: 'contratos', screen: 'Contratos', icon: 'document-text-outline', title: 'Fiscalização de Contratos', description: 'Acompanhe contratos, medições e ocorrências.' },
  { module: 'almoxarifado', screen: 'Almoxarifado', icon: 'cube-outline', title: 'Almoxarifado', description: 'Requisições e movimentações de estoque.' },
  { module: 'patrimonio', screen: 'Patrimonio', icon: 'business-outline', title: 'Patrimônio', description: 'Bens, responsáveis e inventário patrimonial.' },
  { module: 'manutencao', screen: 'Manutencao', icon: 'construct-outline', title: 'Manutenção Patrimonial', description: 'Chamados e ordens de manutenção.' },
  { module: 'frotas', screen: 'Frotas', icon: 'car-outline', title: 'Gestão de Frotas', description: 'Veículos, abastecimentos e manutenção.' },
  { module: 'ouvidoria', screen: 'OuvidoriaMunicipal', icon: 'chatbubbles-outline', title: 'Ouvidoria', description: 'Manifestações e acompanhamento.' },
  { module: 'balcao', screen: 'BalcaoCidadao', icon: 'people-outline', title: 'Balcão do Cidadão', description: 'Solicitações e agendamentos.' },
  { module: 'microempreendedor', screen: 'Microempreendedor', icon: 'briefcase-outline', title: 'Microempreendedor', description: 'Orientação para seu negócio.' },
  { module: 'procuradoria', screen: 'Procuradoria', icon: 'heart-outline', title: 'Procuradoria da Mulher', description: 'Acolhimento e solicitações.' },
  { module: 'esic', screen: 'Esic', icon: 'document-text-outline', title: 'e-SIC', description: 'Acesso à informação e recursos.' },
  { module: 'mensagens', screen: 'Mensagens', icon: 'chatbox-outline', title: 'Mensagens', description: 'Converse com as equipes de {{nomeCurto}}.' },
  { module: 'avaliacoes', screen: 'Avaliacoes', icon: 'star-outline', title: 'Avaliações', description: 'Avalie atendimentos concluídos.' },
  { module: 'piel', screen: 'Piel', icon: 'id-card-outline', title: 'PIEL', description: 'Programa de integração do Legislativo.' },
  { module: 'vereadores', screen: 'Vereadores', icon: 'person-outline', title: 'Vereadores', description: 'Conheça os parlamentares.' },
  { module: 'noticias', screen: 'Noticias', icon: 'newspaper-outline', title: 'Notícias', description: 'Publicações de {{nomeCurto}}.' },
  { module: 'tvCamara', screen: 'TvCamara', icon: 'tv-outline', title: 'TV Câmara', description: 'Vídeos e transmissões.' },
  { module: 'radioWeb', screen: 'RadioCamara', icon: 'radio', title: 'Rádio Câmara', description: 'Ouça a transmissão ao vivo e confira a programação.' },
  { module: 'protocolo', screen: 'Protocolo', icon: 'folder-open-outline', title: 'Protocolo e Processos', description: 'Acompanhe processos e pendências.' },
  { module: 'agendaVereadores', screen: 'GabineteVereador', icon: 'calendar-outline', title: 'Gabinete Vereador', description: 'Demandas e agenda do gabinete.' },
  { module: 'juridico', screen: 'AtendimentoJuridico', icon: 'briefcase-outline', title: 'Atendimento Jurídico', description: 'Orientações e solicitações jurídicas.' },
  { module: 'escolaParlamento', screen: 'EscolaParlamento', icon: 'school-outline', title: 'Escola do Parlamento', description: 'Cursos e formação legislativa.' },
  { module: 'procon', screen: 'Procon', icon: 'shield-checkmark-outline', title: 'PROCON', description: 'Reclamações e agendamentos.' },
  { module: 'recepcao', screen: 'AdminRecepcao', icon: 'qr-code-outline', title: 'Recepção', description: 'Leia QR Codes e confirme agendamentos.', adminOnly: true },
  { module: 'whatsapp', screen: 'AdminWhatsApp', icon: 'logo-whatsapp', title: 'Gestão do WhatsApp', description: 'Acompanhe conversas e solicitações recebidas.', adminOnly: true },
  { module: 'popups', screen: 'AdminPopups', icon: 'chatbox-ellipses-outline', title: 'Pop-ups institucionais', description: 'Configure avisos exibidos no aplicativo e no portal.', systemAdminOnly: true },
];

export default function AtendimentosScreen({ navigation }) {
  const { canUse, canUseAdminApp, role, settings, userEmail } = useMobileModules();
  const bottomBarModules = Array.isArray(settings?.appBottomBarModules) ? settings.appBottomBarModules : [];
  const canManageSystem = ['Admin', 'Administrador'].includes(role) || isSystemRootEmail(settings, userEmail);
  const available = SERVICES.filter(service => {
    if (service.systemAdminOnly) return canManageSystem;
    const requiresAdmin = service.adminOnly || ADMIN_SERVICE_MODULES.has(service.module);
    return (requiresAdmin ? canUseAdminApp(service.module) : canUse(service.module)) && !bottomBarModules.includes(service.module);
  });
  return (
    <PortalBackground>
      <PortalScreenHeader
        navigation={navigation}
        title="Serviços"
        eyebrow="Atendimento digital"
        subtitle="Acesse serviços públicos, solicitações e acompanhe seus atendimentos."
        canGoBack={false}
      />

      <Content showsVerticalScrollIndicator={false}>
        <Inner>
          <ListLabel>Serviços disponíveis</ListLabel>
          {available.length === 0 ? <ListLabel>Nenhum serviço está disponível no momento.</ListLabel> : available.map(service => (
            <ServiceItem key={service.module} onPress={() => navigation.navigate(service.systemAdminOnly ? service.screen : routeForModule(settings, role, service.module, service.screen, userEmail))} activeOpacity={0.78} accessibilityRole="button">
              <PortalIconBadge>
                <Ionicons name={service.icon} size={22} color={portalTheme.primary} />
              </PortalIconBadge>
              <ServiceInfo>
                <ServiceText>{service.title}</ServiceText>
                <ServiceDesc>{service.description.replaceAll('{{nomeCurto}}', settings?.tenant?.shortName || settings?.tenant?.name || 'Câmara Municipal')}</ServiceDesc>
              </ServiceInfo>
              <Ionicons name="chevron-forward" size={20} color={portalTheme.subtle} />
            </ServiceItem>
          ))}
        </Inner>
      </Content>
    </PortalBackground>
  );
}
