import chamberConfig from '../config';
import Constants from 'expo-constants';
import { createContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';


import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    updateProfile
} from 'firebase/auth';
import { addDoc, collection, doc, getDoc, serverTimestamp as firestoreTimestamp, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { auth, firestore } from '../../services/firebaseConfig';
import { getNotificationModule } from '../config/mobileModules';

// 🔔 Expo Notifications
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

const flavorId = chamberConfig.flavorId;

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [profileName, setProfileName] = useState('');
    const [profilePhoto, setProfilePhoto] = useState('');
    const [loading, setLoading] = useState(true);
    const [unreadCount, setUnreadCount] = useState(0);
    const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
    const [unreadCountsByModule, setUnreadCountsByModule] = useState({});
    const [currentLoginActivityId, setCurrentLoginActivityId] = useState(null);
    const lastRecordedLoginRef = useRef(null);

    // 🔐 OBSERVADOR DE LOGIN
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (userState) => {
            setUser(userState);
            setLoading(false);
            if (!userState) {
                setProfileName('');
                setProfilePhoto('');
                return;
            }
            getDoc(doc(firestore, 'users', userState.uid)).then(snapshot => {
                const data = snapshot.data() || {};
                setProfileName(String(data.name || data.nome || '').trim());
                setProfilePhoto(String(data.avatarUrl || data.avatarBase64 || data.photoURL || data.fotoUrl || '').trim());
            }).catch(() => { setProfileName(''); setProfilePhoto(''); });
        });

        return unsubscribe;
    }, []);

    // 🔔 CONFIG GLOBAL DE NOTIFICAÇÃO (IMPORTANTE)
    useEffect(() => {
        Notifications.setNotificationHandler({
            handleNotification: async () => ({
                shouldShowAlert: true,
                shouldPlaySound: true,
                shouldSetBadge: true,
            }),
        });
    }, []);

    // 🔔 REGISTRO DE PUSH TOKEN
    useEffect(() => {
        if (!user) return;

        if (lastRecordedLoginRef.current === user.uid) return;
        lastRecordedLoginRef.current = user.uid;

        const recordLoginActivity = async () => {
            try {
                const activityRef = await addDoc(collection(firestore, 'login-activities'), {
                    flavorId,
                    userId: user.uid,
                    userEmail: user.email || '',
                    deviceName: Device.deviceName || Device.modelName || 'Dispositivo',
                    modelName: Device.modelName || '',
                    osName: Device.osName || '',
                    osVersion: Device.osVersion || '',
                    platform: Platform.OS,
                    appVersion: Constants.expoConfig?.version || '',
                    createdAt: firestoreTimestamp(),
                });
                setCurrentLoginActivityId(activityRef.id);
            } catch (error) {
                console.error('Erro ao registrar atividade de login:', error);
            }
        };

        recordLoginActivity();
    }, [user]);

    useEffect(() => {
        if (!currentLoginActivityId) return undefined;

        const unsubscribe = onSnapshot(
            doc(firestore, 'login-activities', currentLoginActivityId),
            async (snapshot) => {
                if (snapshot.exists() && snapshot.data()?.revoked === true) {
                    lastRecordedLoginRef.current = null;
                    setCurrentLoginActivityId(null);
                    await signOut(auth);
                }
            },
            (error) => {
                console.error('Erro ao monitorar sessão atual:', error);
            },
        );

        return () => unsubscribe();
    }, [currentLoginActivityId]);

    // 🔔 REGISTRO DE PUSH TOKEN
    useEffect(() => {
        if (!user) return;

        const registerForPush = async () => {
            try {
                if (!Device.isDevice) {
                    console.log('Push não funciona em simulador');
                    return;
                }

                const { status } = await Notifications.requestPermissionsAsync({
                    ios: {
                        allowAlert: true,
                        allowBadge: true,
                        allowSound: true,
                    },
                });
                if (status !== 'granted') {
                    console.log('Permissão de notificação negada');
                    return;
                }

                const token = (await Notifications.getExpoPushTokenAsync({
                    projectId: chamberConfig.eas.projectId
                })).data;

                try {
                    await updateDoc(doc(firestore, 'users', user.uid), {
                        pushToken: token,
                        updatedAt: firestoreTimestamp()
                    });
                } catch (fsError) {
                    console.error("Erro ao atualizar pushToken no Firestore:", fsError);
                }

                console.log('Push token salvo:', token);

            } catch (error) {
                console.log('Erro ao registrar push:', error);
            }
        };

        registerForPush();
    }, [user]);

    // 🔔 LISTENER DE NOVAS NOTIFICAÇÕES (FOREGROUND/BACKGROUND)
    useEffect(() => {
        if (!user) return;

        // Começamos a ouvir apenas notificações criadas a partir de agora
        // Otimização: Filtramos pelo usuário logado no Firestore para evitar processamento excessivo
        const q = query(
            collection(firestore, 'notifications'), 
            where('flavorId', '==', flavorId),
            where('userId', '==', user.uid)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            snapshot.docChanges().forEach(async (change) => {
                if (change.type === 'added') {
                    const notification = change.doc.data();
                    
                    // Firestore timestamps podem ser objetos ou números.
                    const createdAt = notification.createdAt?.toMillis 
                        ? notification.createdAt.toMillis() 
                        : (notification.createdAt || 0);

                    // Evita disparar push para notificações antigas no primeiro carregamento
                    const isRecent = createdAt > (Date.now() - 60000); 

                    if (isRecent && notification.read !== true && notification.isRead !== true) {
                        await Notifications.scheduleNotificationAsync({
                            content: {
                                title: notification.tituloNotification || 'Nova Notificação',
                                body: notification.descricaoNotification || 'Você recebeu uma atualização.',
                                data: notification.data || { screen: 'Notificacoes' },
                                sound: true,
                            },
                            trigger: null,
                        });
                    }
                }
            });
        });

        return () => unsubscribe();
    }, [user]);

    // 🔔 CONTADOR DE NOTIFICAÇÕES NÃO LIDAS
    useEffect(() => {
        if (!user) {
            setUnreadCount(0);
            setUnreadMessagesCount(0);
            setUnreadCountsByModule({});
            return;
        }

        // Filtramos por flavorId e userId para performance
        const q = query(
            collection(firestore, 'notifications'), 
            where('flavorId', '==', flavorId),
            where('userId', '==', user.uid)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            let count = 0;
            let messageCount = 0;
            const countsByModule = {};
            snapshot.forEach((docSnap) => {
                const notif = docSnap.data();
                if (notif.read !== true && notif.isRead !== true) {
                    count++;

                    const moduleId = getNotificationModule(notif);
                    if (moduleId) countsByModule[moduleId] = (countsByModule[moduleId] || 0) + 1;

                    const description = String(notif.descricaoNotification || '').toLowerCase();
                    const isMessageNotification =
                        description.includes('mensagem') ||
                        description.includes('respondeu') ||
                        description.includes('administrador');

                    if (isMessageNotification) {
                        messageCount++;
                    }
                }
            });
            setUnreadCount(count);
            setUnreadMessagesCount(messageCount);
            setUnreadCountsByModule(countsByModule);
        });

        return () => unsubscribe();
    }, [user]);

    // Mantém o contador de notificações sincronizado com o badge nativo do app.
    useEffect(() => {
        Notifications.setBadgeCountAsync(user ? unreadCount : 0).catch(error => {
            console.warn('Não foi possível atualizar o badge de notificações:', error?.message || error);
        });
    }, [user, unreadCount]);

    // 🔐 LOGIN
    const login = async (email, password) => {
        try {
            await signInWithEmailAndPassword(auth, email, password);
        } catch (error) {
            console.error('Erro login:', error);
            throw error;
        }
    };

    // 🆕 REGISTRO
    const register = async (email, password, extraData = {}) => {
        try {
            const { user: newUser } = await createUserWithEmailAndPassword(auth, email, password);

            if (extraData.name || extraData.nome) {
                await updateProfile(newUser, { displayName: extraData.name || extraData.nome });
            }

            const userData = {
                ...extraData,
                email,
                createdAt: firestoreTimestamp(),
                flavorId: flavorId
            };

            try {
                await setDoc(doc(firestore, 'users', newUser.uid), userData);
            } catch (fsError) {
                console.error("Erro ao salvar usuário no Firestore:", fsError);
            }

            return newUser;
        } catch (error) {
            console.error('Erro register:', error);
            throw error;
        }
    };

    // 🚪 LOGOUT
    const logout = async () => {
        try {
            lastRecordedLoginRef.current = null;
            setCurrentLoginActivityId(null);
            await signOut(auth);
        } catch (error) {
            console.error('Erro logout:', error);
        }
    };

    // 🔑 REDEFINIR SENHA
    const resetPassword = async (email) => {
        try {
            await sendPasswordResetEmail(auth, email);
        } catch (error) {
            console.error('Erro reset password:', error);
            throw error;
        }
    };

    return (
        <AuthContext.Provider value={{
            user,
            profileName,
            profilePhoto,
            loading,
            login,
            register,
            logout,
            resetPassword,
            unreadCount,
            unreadMessagesCount,
            unreadCountsByModule,
            currentLoginActivityId,
        }}>
            {children}
        </AuthContext.Provider>
    );
};
