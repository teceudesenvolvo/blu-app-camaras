const PROFILE_FIELDS = [
  'name',
  'email',
  'phone',
  'cpf',
  'estadoCivil',
  'dataNascimento',
  'sexo',
  'cep',
  'address',
  'numero',
  'complemento',
  'neighborhood',
  'city',
  'state',
  'avatar',
];

const hasValue = value => value !== undefined && value !== null && String(value).trim().length > 0;

export function getProfileCompletion(profile = {}, email = '') {
  const avatar = profile.avatarUrl || profile.avatarBase64 || profile.avatarUri;
  const values = {
    ...profile,
    name: profile.name || profile.nome,
    email: profile.email || email,
    phone: profile.phone || profile.telefone,
    address: profile.address || profile.endereco,
    neighborhood: profile.neighborhood || profile.bairro,
    state: profile.state || profile.uf,
    avatar,
  };
  const completed = PROFILE_FIELDS.filter(field => hasValue(values[field])).length;
  return Math.round((completed / PROFILE_FIELDS.length) * 100);
}

export function getProfileLevel(completion) {
  if (completion >= 80) return { name: 'Ouro', color: '#f4bd3d', icon: 'medal' };
  if (completion >= 50) return { name: 'Prata', color: '#c5d0dc', icon: 'medal' };
  return { name: 'Bronze', color: '#cd8b59', icon: 'medal' };
}
