import chamberConfig from '../config';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, View } from 'react-native';
import styled, { useTheme } from 'styled-components/native';
import { firestore } from '../../services/firebaseConfig';
import { AuthContext } from '../context/AuthContext';
import { useSystemControl } from '../context/SystemControlContext';
import { stopPanicLocationTracking } from '../services/panicLocationTask';

const flavorId = chamberConfig.flavorId;
const LOCATION_CONSENT_VERSION = 'panic-location-v1';
const OFFICIAL_SOURCES = [
    { label: 'Ligue 180 e orientações oficiais', url: 'https://www.gov.br/mulheres/pt-br/ligue180' },
    { label: 'Lei Maria da Penha', url: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/lei/l11340.htm' },
    { label: 'Direitos sobre dados pessoais (ANPD)', url: 'https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares' },
];


const Container = styled.View`
  flex: 1;
  background-color: ${({ theme }) => theme.portal.page};
`;

const Header = styled.View`
  flex-direction: row;
  align-items: center;
  padding: 50px 20px 20px 20px;
  background-color: ${({ theme }) => theme.portal.card};
`;

const BackButton = styled.TouchableOpacity`
  padding: 5px;
`;

const HeaderTitle = styled.Text`
  flex: 1;
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  color: ${({ theme }) => theme.portal.text};
  margin-right: 30px;
`;

const Content = styled.ScrollView.attrs({ contentContainerStyle: { padding: 20, paddingBottom: 42 } })`
  flex: 1;
`;

const ConsentCard = styled.View`
  margin: 0 0 18px;
  padding: 15px;
  border-radius: 12px;
  background-color: ${({ theme }) => theme.portal.pageAlt};
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
`;

const ConsentHeading = styled.Text`
  font-size: 15px;
  line-height: 21px;
  font-weight: 900;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 8px;
`;

const ConsentBody = styled.Text`
  font-size: 13px;
  line-height: 19px;
  color: ${({ theme }) => theme.portal.muted};
  margin-bottom: 12px;
`;

const ConsentToggle = styled.TouchableOpacity`
  flex-direction: row;
  align-items: flex-start;
  margin-top: 2px;
  margin-bottom: 8px;
`;

const ConsentBox = styled.View`
  width: 22px;
  height: 22px;
  border-radius: 5px;
  border-width: 2px;
  border-color: ${({ theme, checked }) => checked ? theme.portal.primary : theme.portal.border};
  background-color: ${({ theme, checked }) => checked ? theme.portal.primary : 'transparent'};
  align-items: center;
  justify-content: center;
  margin-right: 10px;
`;

const ConsentLabel = styled.Text`
  flex: 1;
  font-size: 13px;
  line-height: 19px;
  font-weight: 800;
  color: ${({ theme }) => theme.portal.text};
`;

const InstitutionalText = styled.Text`
  font-size: 12px;
  line-height: 18px;
  color: ${({ theme }) => theme.portal.muted};
  margin-top: 8px;
`;

const Sources = styled.View`
  margin-top: 9px;
`;

const SourceLink = styled.Text`
  font-size: 13px;
  line-height: 21px;
  color: ${({ theme }) => theme.portal.primary};
  font-weight: 800;
`;

const ContentSpacer = styled.View`
  height: 14px;
`;

const FormContent = styled.View`
  padding: 0;
`;

const Card = styled.View`
  background-color: ${({ theme }) => theme.portal.card};
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
  border-radius: 20px;
  padding: 25px;
  shadow-color: #000;
  shadow-offset: 0px 4px;
  shadow-opacity: 0.05;
  shadow-radius: 10px;
  elevation: 3;
`;

const InfoText = styled.Text`
  font-size: 14px;
  color: ${({ theme }) => theme.portal.muted};
  text-align: center;
  line-height: 20px;
  margin-bottom: 25px;
`;

const Label = styled.Text`
  font-size: 14px;
  font-weight: 700;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 8px;
`;

const Input = styled.TextInput`
  background-color: ${({ theme }) => theme.portal.pageAlt};
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
  border-radius: 10px;
  padding: 15px;
  font-size: 16px;
  color: ${({ theme }) => theme.portal.text};
  margin-bottom: 20px;
`;

const SaveButton = styled.TouchableOpacity`
  background-color: #a21caf;
  border-radius: 12px;
  padding: 18px;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
`;

const SaveButtonText = styled.Text`
  color: #fff;
  font-size: 16px;
  font-weight: bold;
`;

const InviteStatus = styled.Text`
  color: ${({ theme, failed }) => failed ? theme.portal.danger || '#dc2626' : theme.portal.muted};
  font-size: 13px;
  line-height: 19px;
  margin: -8px 0 14px;
`;

export default function ContatoConfiancaScreen({ navigation }) {
    const theme = useTheme();
    const { user } = useContext(AuthContext);
    const { settings } = useSystemControl();
    const institutionName = settings?.tenant?.name || chamberConfig.institutionName || 'Câmara Municipal';
    const [email, setEmail] = useState('');
    const [telefone, setTelefone] = useState('');
    const [locationConsent, setLocationConsent] = useState(false);
    const [inviteEmailStatus, setInviteEmailStatus] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!user) return;

        const configRef = doc(firestore, 'procuradoria-mulher-btn-panico', user.uid);
        const unsubscribe = onSnapshot(configRef, (snapshot) => {
            if (snapshot.exists()) {
                const data = snapshot.data();
                setEmail(data.email || '');
                setTelefone(data.telefone || '');
                setInviteEmailStatus(data.inviteEmailStatus || '');
                setLocationConsent(data.locationBackgroundConsent === true);
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    const handleSave = async () => {
        const normalizedEmail = String(email || '').trim().toLowerCase();
        if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            Alert.alert('E-mail inválido', 'Informe um e-mail válido para enviarmos o convite com os links para baixar o aplicativo.');
            return;
        }
        if (!String(telefone || '').trim()) {
            Alert.alert('Telefone obrigatório', 'Informe o telefone da pessoa de confiança.');
            return;
        }

        setSaving(true);
        try {
            let backgroundPermissionGranted = false;
            if (locationConsent) {
                let foregroundPermission = await Location.getForegroundPermissionsAsync();
                if (foregroundPermission.status !== 'granted') {
                    foregroundPermission = await Location.requestForegroundPermissionsAsync();
                }

                if (foregroundPermission.status === 'granted') {
                    let backgroundPermission = await Location.getBackgroundPermissionsAsync();
                    if (backgroundPermission.status !== 'granted' && backgroundPermission.canAskAgain !== false) {
                        backgroundPermission = await Location.requestBackgroundPermissionsAsync();
                    }
                    backgroundPermissionGranted = backgroundPermission.status === 'granted';
                }
            } else {
                await stopPanicLocationTracking();
            }

            await persistContact(normalizedEmail, { backgroundPermissionGranted });
        } catch (error) {
            console.error(error);
            Alert.alert('Não foi possível salvar', 'Confira sua conexão e tente novamente.');
        } finally {
            setSaving(false);
        }
    };

    const persistContact = async (normalizedEmail, { backgroundPermissionGranted }) => {
        try {
            const configRef = doc(firestore, 'procuradoria-mulher-btn-panico', user.uid);
            await setDoc(configRef, {
                email: normalizedEmail,
                telefone,
                flavorId,
                userId: user.uid,
                locationBackgroundConsent: locationConsent,
                locationConsentVersion: locationConsent ? LOCATION_CONSENT_VERSION : null,
                locationConsentAt: locationConsent ? serverTimestamp() : null,
                locationPermissionGranted: backgroundPermissionGranted,
                inviteEmailStatus: 'pending',
                inviteEmailError: null,
                inviteRequestedAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            const trackingMessage = backgroundPermissionGranted
                ? ' O compartilhamento contínuo está autorizado e será iniciado somente quando você acionar o Botão do Pânico.'
                : ' O Botão do Pânico continuará enviando a localização atual; as atualizações em segundo plano não estão autorizadas.';
            Alert.alert('Contato salvo', `Enviaremos para ${normalizedEmail} um convite com os links para baixar o aplicativo.${trackingMessage}`);
        } catch (error) {
            console.error(error);
            throw error;
        }
    };

    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.portal.page }}>
                <ActivityIndicator size="large" color={theme.portal.primary} />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}
        >
            <Container>
                <Header>
                    <BackButton onPress={() => navigation.goBack()}>
                        <Ionicons name="arrow-back" size={24} color={theme.portal.text} />
                    </BackButton>
                    <HeaderTitle>Contato de Confiança</HeaderTitle>
                </Header>

                <Content keyboardShouldPersistTaps="handled">
                    <FormContent>
                    <Card>
                        <InfoText>
                            Informe telefone e e-mail da pessoa de confiança. Ela receberá um convite com os links para baixar o aplicativo.
                        </InfoText>

                        <ConsentCard>
                            <ConsentHeading>Compartilhamento de localização</ConsentHeading>
                            <ConsentBody>
                                Ao acionar o Botão do Pânico, sua posição será compartilhada com o contato de confiança e a equipe autorizada da Procuradoria da Mulher. Se você autorizar abaixo e permitir o acesso “Sempre” no Android, o app também poderá atualizar a localização em segundo plano por até 4 horas.
                            </ConsentBody>
                            <ConsentToggle
                                onPress={() => setLocationConsent(value => !value)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: locationConsent }}
                            >
                                <ConsentBox checked={locationConsent}>
                                    {locationConsent ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
                                </ConsentBox>
                                <ConsentLabel>Autorizo as atualizações da minha localização durante um alerta de pânico.</ConsentLabel>
                            </ConsentToggle>
                            <ConsentBody>
                                Sem esta autorização, o botão ainda poderá enviar a posição atual quando acionado, mas não haverá atualizações contínuas em segundo plano. A permissão só será usada durante um alerta ativo.
                            </ConsentBody>
                            <InstitutionalText>
                                Recurso institucional da Procuradoria da Mulher vinculada à {institutionName}. O app não substitui atendimento de emergência. Em risco imediato, ligue 190; o Ligue 180 oferece orientação e atendimento especializado.
                            </InstitutionalText>
                            <Sources>
                                {OFFICIAL_SOURCES.map(source => (
                                    <SourceLink key={source.url} onPress={() => Linking.openURL(source.url)} accessibilityRole="link">
                                        {source.label}
                                    </SourceLink>
                                ))}
                            </Sources>
                        </ConsentCard>

                        <Label>E-mail do Contato</Label>
                        <Input
                            value={email}
                            onChangeText={setEmail}
                            placeholder="Digite o e-mail"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            placeholderTextColor={theme.portal.subtle}
                        />
                        {inviteEmailStatus ? <InviteStatus failed={inviteEmailStatus === 'failed'}>
                            {inviteEmailStatus === 'sent' ? `Convite enviado para ${email}.` : inviteEmailStatus === 'failed' ? 'Não foi possível enviar o convite. Confira o e-mail e toque em Salvar e enviar convite para tentar novamente.' : inviteEmailStatus === 'sending' ? 'Enviando o convite por e-mail...' : 'O convite será enviado após salvar.'}
                        </InviteStatus> : null}

                        <Label>Telefone do Contato</Label>
                        <Input
                            value={telefone}
                            onChangeText={setTelefone}
                            placeholder="Digite o telefone"
                            keyboardType="phone-pad"
                            placeholderTextColor={theme.portal.subtle}
                        />

                        <SaveButton activeOpacity={0.8} onPress={handleSave} disabled={saving}>
                            {saving ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <SaveButtonText>Salvar e enviar convite</SaveButtonText>
                            )}
                        </SaveButton>
                    </Card>
                    <ContentSpacer />
                    </FormContent>
                </Content>
            </Container>
        </KeyboardAvoidingView>
    );
}
