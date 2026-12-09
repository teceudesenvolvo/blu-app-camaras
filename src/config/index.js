import Constants from 'expo-constants';

const config = Constants.expoConfig?.extra;
if (!config?.flavorId) {
  throw new Error('Configuracao white-label ausente no Expo. Inicie o Metro na raiz do app e confira app.config.js.');
}
if (!config?.firebase?.projectId) {
  throw new Error('Configuracao Firebase ausente no Expo. Confira REACT_APP_FIREBASE_PROJECT_ID no .env e reinicie o Metro.');
}
export default config;
