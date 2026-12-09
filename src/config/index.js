import Constants from 'expo-constants';
import tenant from '../../flavors/aracoiaba/config.json';

const runtimeConfig = Constants.expoConfig?.extra || Constants.manifest?.extra || {};
const runtimeFirebase = runtimeConfig.firebase || {};

// A config nativa pode estar ausente em builds locais antigos ou em clients
// que não embutiram o manifesto dinâmico. O flavor deste clone é o fallback.
const config = {
  ...tenant,
  ...runtimeConfig,
  firebase: {
    ...tenant.firebase,
    ...runtimeFirebase,
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || runtimeFirebase.apiKey || tenant.firebase.apiKey,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || runtimeFirebase.authDomain || tenant.firebase.authDomain,
    databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL || runtimeFirebase.databaseURL || tenant.firebase.databaseURL,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || runtimeFirebase.projectId || tenant.firebase.projectId,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || runtimeFirebase.storageBucket || tenant.firebase.storageBucket,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || runtimeFirebase.messagingSenderId || tenant.firebase.messagingSenderId,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || runtimeFirebase.appId || tenant.firebase.appId,
    measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || runtimeFirebase.measurementId || tenant.firebase.measurementId,
  },
};

if (!config.flavorId || !config.firebase?.projectId) {
  throw new Error('Configuracao white-label ou Firebase ausente. Confira o arquivo .env e reinicie o Expo.');
}
export default config;
