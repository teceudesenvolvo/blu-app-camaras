import Constants from 'expo-constants';
import aracoiabaTenant from '../../flavors/aracoiaba/config.json';
import paraipabaTenant from '../../flavors/paraipaba/config.json';

const runtimeConfig = Constants.expoConfig?.extra || Constants.manifest?.extra || {};
const runtimeFirebase = runtimeConfig.firebase || {};
const tenants = { aracoiaba: aracoiabaTenant, paraipaba: paraipabaTenant };
const selectedFlavor = runtimeConfig.activeFlavorId
  || process.env.EXPO_PUBLIC_FLAVOR_ID
  || runtimeConfig.flavorId
  || process.env.CAMARA
  || 'paraipaba';
const tenant = tenants[selectedFlavor];
const runtimeFlavor = runtimeConfig.activeFlavorId || runtimeConfig.flavorId;
const useRuntimeConfig = !runtimeFlavor || runtimeFlavor === selectedFlavor;

if (!tenant) throw new Error(`Tenant nao configurado: ${selectedFlavor}`);

// A config nativa pode estar ausente em builds locais antigos ou em clients
// que não embutiram o manifesto dinâmico. O flavor deste clone é o fallback.
const config = {
  ...tenant,
  ...(useRuntimeConfig ? runtimeConfig : {}),
  flavorId: selectedFlavor,
  firebase: {
    ...tenant.firebase,
    ...(useRuntimeConfig ? runtimeFirebase : {}),
  },
};

if (!config.flavorId || !config.firebase?.projectId) {
  throw new Error('Configuracao white-label ou Firebase ausente. Confira o arquivo .env e reinicie o Expo.');
}
export default config;
