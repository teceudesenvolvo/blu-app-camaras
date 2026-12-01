import chamberConfig from '../config';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, View } from 'react-native';
import styled, { useTheme } from 'styled-components/native';
import { firestore } from '../../services/firebaseConfig';
import { AuthContext } from '../context/AuthContext';

const flavorId = chamberConfig.flavorId;
const ALWAYS_LOCATION_MESSAGE = 'Para enviar sua localização em tempo real ao contato de confiança durante um alerta, o acesso à localização precisa ficar definido como “Sempre”. O compartilhamento dura até 4 horas e pode ser interrompido pelo sistema se essa permissão for desativada.';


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

const Content = styled.View`
  padding: 20px;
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
    const [email, setEmail] = useState('');
    const [telefone, setTelefone] = useState('');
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
            let foregroundPermission = await Location.getForegroundPermissionsAsync();
            if (foregroundPermission.status !== 'granted') {
                foregroundPermission = await Location.requestForegroundPermissionsAsync();
            }
            if (foregroundPermission.status !== 'granted') {
                Alert.alert('Permissão de localização necessária', 'Permita o acesso à localização para configurar o contato de confiança e usar o botão do pânico.');
                return;
            }

            const backgroundPermission = await Location.getBackgroundPermissionsAsync();
            if (backgroundPermission.status !== 'granted') {
                setSaving(false);
                Alert.alert('Ative a localização “Sempre”', ALWAYS_LOCATION_MESSAGE, [
                    { text: 'Agora não', style: 'cancel' },
                    {
                        text: 'Continuar',
                        onPress: async () => {
                            setSaving(true);
                            try {
                                const permission = await Location.requestBackgroundPermissionsAsync();
                                if (permission.status !== 'granted') {
                                    Alert.alert('Permissão não ativada', ALWAYS_LOCATION_MESSAGE, [
                                        { text: 'Cancelar', style: 'cancel' },
                                        { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
                                    ]);
                                    return;
                                }
                                await persistContact(normalizedEmail);
                            } catch (permissionError) {
                                console.error('Erro ao solicitar localização em segundo plano:', permissionError);
                                Alert.alert('Não foi possível ativar', 'Abra os Ajustes do aplicativo e permita o acesso à localização “Sempre”.');
                            } finally {
                                setSaving(false);
                            }
                        },
                    },
                ]);
                return;
            }

            await persistContact(normalizedEmail);
        } catch (error) {
            console.error(error);
            Alert.alert('Erro', 'Não foi possível salvar o contato.');
        } finally {
            setSaving(false);
        }
    };

    const persistContact = async normalizedEmail => {
        try {
            const configRef = doc(firestore, 'procuradoria-mulher-btn-panico', user.uid);
            await setDoc(configRef, {
                email: normalizedEmail,
                telefone,
                flavorId,
                userId: user.uid,
                inviteEmailStatus: 'pending',
                inviteEmailError: null,
                inviteRequestedAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            Alert.alert('Contato salvo', `Enviaremos para ${normalizedEmail} um convite com os links para baixar o aplicativo.`);
        } catch (error) {
            console.error(error);
            Alert.alert('Erro', 'Não foi possível salvar o contato.');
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

                <Content>
                    <Card>
                        <InfoText>
                            Informe telefone e e-mail da pessoa de confiança. Ela receberá um convite com os links do aplicativo. Para compartilhar a localização durante um alerta, permita o acesso “Sempre”.
                        </InfoText>
                        <InviteStatus>{ALWAYS_LOCATION_MESSAGE}</InviteStatus>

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
                </Content>
            </Container>
        </KeyboardAvoidingView>
    );
}
