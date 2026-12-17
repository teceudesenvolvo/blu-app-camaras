import config from '../src/config';
import { getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, getReactNativePersistence } from "firebase/auth";
import { getFunctions } from "firebase/functions";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';



// Use a tenant-specific app name so Fast Refresh or a tenant/config change
// cannot collide with a stale [DEFAULT] app initialized earlier in the session.
const appName = `blu-${config.firebase.projectId}-${String(config.firebase.appId || '')
  .replace(/[^a-zA-Z0-9_-]/g, '_')}`;
const app = getApps().find(candidate => candidate.name === appName)
    || initializeApp(config.firebase, appName);

// Inicializa o Auth com persistência via AsyncStorage
const auth = (() => {
    try {
        return initializeAuth(app, {
            persistence: getReactNativePersistence(ReactNativeAsyncStorage)
        });
    } catch (error) {
        if (error.code === 'auth/already-initialized') return getAuth(app);
        throw error;
    }
})();

// O transporte WebChannel pode cair repetidamente em simuladores e algumas
// redes móveis. Long polling mantém as escutas do Firestore estáveis no RN.
const firestore = (() => {
    try {
        return initializeFirestore(app, {
            experimentalForceLongPolling: true,
            useFetchStreams: false,
        });
    } catch (error) {
        if (error.code === 'failed-precondition' && /already been initialized/i.test(error.message)) {
            return getFirestore(app);
        }
        throw error;
    }
})();
const storage = getStorage(app);
const functions = getFunctions(app, config.functionsRegion);

export { auth, firestore, functions, storage };
export default app;
