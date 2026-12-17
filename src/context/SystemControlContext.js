import { doc, onSnapshot } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { firestore } from '../../services/firebaseConfig';
import { DEFAULT_MODULE_SETTINGS } from '../config/mobileModules';
import chamberConfig from '../config';

const SystemControlContext = createContext(null);

const matchesActiveTenant = (tenant = {}) => {
  const identity = [tenant.name, tenant.shortName, tenant.city, tenant.slug, tenant.cityId, tenant.flavorId]
    .filter(value => typeof value === 'string')
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const tenantTerms = [chamberConfig.cityId, chamberConfig.municipality]
    .filter(Boolean)
    .map(value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());

  return Boolean(identity && tenantTerms.some(term => identity.includes(term)));
};

const mergeSettings = (current, data = {}) => {
  const remoteTenant = data.tenant || {};
  const remoteTenantMatches = matchesActiveTenant(remoteTenant);
  return {
    ...current,
    ...data,
    tenant: remoteTenantMatches ? { ...current.tenant, ...remoteTenant } : current.tenant,
    design: remoteTenantMatches ? { ...current.design, ...(data.design || {}) } : current.design,
    branding: remoteTenantMatches ? { ...current.branding, ...(data.branding || {}) } : current.branding,
    integrations: { ...current.integrations, ...(data.integrations || {}) },
    externalApis: Array.isArray(data.externalApis) ? data.externalApis : current.externalApis || [],
    apiFeatures: { ...current.apiFeatures, ...(data.apiFeatures || {}) },
    modules: Object.fromEntries(
      Object.keys({ ...DEFAULT_MODULE_SETTINGS, ...(data.modules || {}) }).map(id => [
        id,
        { ...(DEFAULT_MODULE_SETTINGS[id] || {}), ...(data.modules?.[id] || {}) },
      ]),
    ),
  };
};

const defaults = {
  appBottomBarModules: ['servicos', 'licitacoes', 'mensagens'],
  tenant: {
    name: chamberConfig.institutionName,
    shortName: chamberConfig.cityName,
    city: chamberConfig.municipality,
    state: chamberConfig.state,
    phone: '', email: '', website: '',
  },
  design: {
    primaryColor: chamberConfig.primaryColor || '#025AA1',
    secondaryColor: chamberConfig.secondaryColor || '#0284C7',
    buttonColor: chamberConfig.primaryColor || '#025AA1', buttonTextColor: '#FFFFFF',
    accentColor: '#F59E0B', backgroundColor: '#F3F8FE', textColor: '#64748B',
    strongTextColor: '#10233F', mutedTextColor: '#64748B',
    darkBackgroundColor: '#071827', darkSurfaceColor: '#133450', darkRaisedSurfaceColor: '#143957',
    darkTextColor: '#E8F2FB', darkStrongTextColor: '#F4F9FD', darkMutedTextColor: '#B9CEE0',
    darkBorderColor: '#315D7D', darkInputBackgroundColor: '#102F49', darkPrimaryColor: '#42A9D5',
    darkButtonColor: '#42A9D5', darkButtonTextColor: '#FFFFFF', darkAccentColor: '#FBBF24',
    borderRadius: 14,
  },
  branding: { logoUrl: '', compactLogoUrl: '', loginCoverUrl: '', logoAlt: 'Câmara Municipal' },
  integrations: {
    functionsBaseUrl: '',
    publicApiUrl: '',
    youtubeApiUrl: '',
    legislativeApi: { enabled: false, url: '', responsePath: '', fields: {
      id: 'id', name: 'nome', cargo: 'nome_parlamentar',
      party: 'partido.sigla', photo: 'foto', email: 'email', userId: 'userId',
    } },
    procurementApi: {
      enabled: false,
      provider: 'PNCP',
      organizationCnpj: '',
      url: '',
      responsePath: '',
      fields: {},
    },
  },
  apiFeatures: {}, externalApis: [], modules: DEFAULT_MODULE_SETTINGS, appHomeModules: [],
};

export function SystemControlProvider({ children }) {
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => onSnapshot(doc(firestore, 'system-control', 'portal'), snapshot => {
    setSettings(current => mergeSettings(current, snapshot.exists() ? snapshot.data() : {}));
    setLoading(false);
    setError(null);
  }, failure => {
    console.warn('Falha ao carregar o Controle do Sistema:', failure.code || failure.message);
    setError(failure);
    setLoading(false);
  }), []);

  const value = useMemo(() => ({ settings, loading, error }), [settings, loading, error]);
  return <SystemControlContext.Provider value={value}>{children}</SystemControlContext.Provider>;
}

export const useSystemControl = () => useContext(SystemControlContext) || { settings: defaults, loading: true, error: null };
