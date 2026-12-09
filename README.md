# App Câmara de Araçoiaba

Aplicativo white-label para Câmaras Municipais. O código de telas e serviços é compartilhado; cada clone possui identidade visual, Firebase, aplicativos nativos, projeto EAS e publicação próprios.

## Pré-requisitos

- Node.js 20 ou superior
- npm
- conta Firebase com permissão no projeto
- conta Expo/EAS para builds
- Xcode e CocoaPods para desenvolvimento iOS local
- Android Studio/SDK para desenvolvimento Android local
- contas Apple Developer/App Store Connect e Google Play Console para publicar

## Configuração pendente para builds de loja

Os dados enviados configuram o Firebase Web. Para builds nativos e publicação, este clone ainda precisa dos arquivos `GoogleService-Info.plist` e `google-services.json` registrados para o bundle/package de Araçoiaba, além de um `easProjectId` próprio. O logo, ícone e splash atuais ainda são os assets herdados do matriz e devem ser substituídos pela identidade visual oficial antes de publicar. As credenciais de App Store Connect e Google Play também precisam ser cadastradas nas contas da Câmara.

## Como clonar

```sh
git clone <url-do-repositorio> blu-app-<slug>
cd blu-app-<slug>
npm install
cp .env.example .env
```

O fluxo normal não exige `CAMARA=...`. Quando existe apenas um diretório em `flavors/` com `config.json`, ele é selecionado automaticamente. `CAMARA` continua disponível somente como override técnico para testes com mais de um flavor.

## Configuração do tenant

1. Este clone usa `flavors/aracoiaba` e o projeto Firebase `cm-aracoiaba`.
2. Edite `flavors/<slug>/config.json` com nome, município, UF, módulos, cores, assets, identificadores nativos e projeto EAS.
3. Remova o flavor de exemplo ou mantenha somente um `config.json` no clone. O slug do diretório deve ser igual a `flavorId`.
4. Substitua os assets referenciados no JSON pela identidade visual oficial da Câmara.
5. Confirme/registre o Bundle Identifier e o package name nas contas de publicação de Araçoiaba.
6. Gere os arquivos nativos do Firebase para os dois aplicativos no projeto `cm-aracoiaba`:
   - iOS: `services/firebase/<slug>/GoogleService-Info.plist`
   - Android: `flavors/<slug>/google-services.json`
7. Configure `googleServicesFile` e `easProjectId` no flavor após criar o projeto EAS de Araçoiaba.

O código compartilhado fica em `src/`. Não troque a Câmara editando telas ou criando condicionais espalhadas pelo app; a configuração deve ficar no flavor e no `.env`.

## Alterar nome e ícone do aplicativo

Use o comando abaixo no clone da Câmara para definir o nome exibido no dispositivo e fornecer um ícone PNG quadrado de pelo menos 1024 × 1024 pixels:

```sh
npm run app:identity -- \
  --name "Câmara Municipal de Exemplo" \
  --icon ./identidade/icone-1024.png
```

O script atualiza `name` e o caminho do ícone no arquivo do flavor, além de copiar o PNG para `flavors/<slug>/assets/app-icon.png`. Ele configura o ícone adaptativo do Android e o ícone do iOS e favicon pelo `app.config.js`. Para revisar sem gravar arquivos, acrescente `--dry-run`. Se o clone tiver mais de um flavor, informe `--flavor <slug>`.

Essa mudança não exige editar componentes ou telas, mas nome e ícone fazem parte do pacote nativo. Gere e distribua um novo build para que apareçam no iOS e Android:

```sh
npx expo prebuild --clean
npx expo run:ios
# ou
npx expo run:android
```

Em produção, faça um novo EAS Build e publique a versão atualizada nas lojas. Alterações no portal ou uma atualização OTA não substituem os ícones nem o nome já instalados no dispositivo.

A TV Câmara prioriza `system-control/portal.integrations.youtubeApiUrl`, configurado pelo portal. O endpoint derivado do projeto Firebase do build permanece apenas como fallback para instalações que ainda não publicaram essa configuração.

As logomarcas exibidas dentro do aplicativo podem ser administradas pelo portal em `system-control/portal > branding`. O app prioriza `branding.logoUrl` do Firebase e usa o logo local do flavor como fallback para login, cadastro e inicialização offline.

O ícone instalado, splash screen, favicon nativo e ícone enviado às lojas não podem ser alterados depois que o app iniciou. Eles precisam continuar nos assets do flavor e ser atualizados antes de cada novo build.

## Requisições Firebase e clones

As telas podem usar collections como `noticias`, `users`, `balcao-cidadao` e `vereadores`, pois esses nomes são o contrato de dados compartilhado entre o app e o portal. Elas não apontam para um projeto específico: `services/firebaseConfig.js` inicializa Auth, Firestore, Storage e Functions exclusivamente com `src/config`, que vem do `.env` e do flavor resolvido pelo `app.config.js`.

Ao criar um clone, não altere essas telas para trocar o Firebase. Troque apenas `.env`, `config.json`, arquivos Google Services, `firebase use --add` e os secrets das Functions. Assim, uma atualização do núcleo continua aplicável aos repositórios clonados.

Os únicos pontos que podem conter dados do tenant são configuração, assets, regras e backend de implantação. O `config:check` valida a existência dos arquivos nativos do Firebase quando seus caminhos forem configurados.

## Firebase por clone

Cada clone deve apontar para um projeto Firebase diferente. O arquivo `.env` da raiz usa os mesmos nomes `REACT_APP_FIREBASE_*` do BluPortalServicosCamaras. O `app.config.js` encaminha esses valores para o Expo; o prefixo legado `EXPO_PUBLIC_FIREBASE_*` segue aceito durante a transição:

```dotenv
REACT_APP_FIREBASE_API_KEY=...
REACT_APP_FIREBASE_AUTH_DOMAIN=...
REACT_APP_FIREBASE_DATABASE_URL=...
REACT_APP_FIREBASE_PROJECT_ID=...
REACT_APP_FIREBASE_STORAGE_BUCKET=...
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=...
REACT_APP_FIREBASE_APP_ID=...
REACT_APP_FIREBASE_MEASUREMENT_ID=...
REACT_APP_FIREBASE_FUNCTIONS_REGION=us-central1
REACT_APP_FIREBASE_YOUTUBE_FUNCTIONS_REGION=southamerica-east1
REACT_APP_JITSI_DOMAIN=meet.seu-dominio.gov.br
```

A configuração web do Firebase é pública e pode estar no app. Nunca coloque no `.env` chaves privadas, senha de conta de serviço, certificado Apple, refresh token ou segredo do YouTube.

Crie o projeto e selecione-o no Firebase CLI:

```sh
npx firebase-tools login
npx firebase-tools use --add <firebase-project-id>
```

O comando `firebase use --add` cria o `.firebaserc` local do clone. Confira se ele aponta para o mesmo `REACT_APP_FIREBASE_PROJECT_ID` do `.env`.

O `.firebaserc` deste clone já seleciona `cm-aracoiaba`. Inicialize ou valide Authentication, Firestore, Realtime Database (se usado), Storage, Functions e Cloud Messaging no console Firebase.

Publique regras, índices e Functions no projeto correto:

```sh
npx firebase-tools deploy --project <firebase-project-id> --only firestore:rules,firestore:indexes,storage
cd functions
npm install
npx firebase-tools deploy --project <firebase-project-id> --only functions
cd ..
```

## Cloud Functions e segredos

Crie `functions/.env.<firebase-project-id>` a partir de `functions/.env.example`. Segredos devem ser cadastrados no Secret Manager, nunca commitados:

```sh
npx firebase-tools functions:secrets:set GMAIL_APP_PASSWORD --project <firebase-project-id>
```

As Functions usam `APP_FLAVOR_ID`, `APP_DISPLAY_NAME`, `APP_STORE_IOS_URL` e `APP_STORE_ANDROID_URL` para notificações e links. Configure os valores de Araçoiaba no ambiente do projeto `cm-aracoiaba` antes do deploy.

## Desenvolvimento local

```sh
npm install
npm run config:check
npx expo config --type public
npx expo start --clear
```

Para selecionar explicitamente um flavor durante uma migração:

```sh
CAMARA=aracoiaba npx expo start --clear
CAMARA=aracoiaba npx expo config --type public
```

Expo Go não substitui um development build quando o app usa módulos nativos como câmera, notificações ou configurações nativas do Firebase. Use `npx expo run:ios`, `npx expo run:android` ou um build EAS de desenvolvimento.

## Validação antes do build

```sh
npm run config:check
npx expo config --type public --json
npx expo-doctor
npm run lint
git diff --check
```

Confirme `extra.firebase.projectId`, `extra.flavorId`, `extra.eas.projectId`, Bundle Identifier, package name, arquivos Google Services, módulos e assets.

## EAS Build

```sh
npm install --global eas-cli
eas login
eas whoami
eas build:configure
eas build --platform ios --profile production
eas build --platform android --profile production
```

O `eas.json` usa `appVersionSource: remote` e incremento automático no perfil de produção. Para cada clone, substitua os dados de `submit.production.ios` pelos valores da própria App Store Connect. O Android pode ser enviado manualmente pelo arquivo `.aab`.

## Publicação

### Apple

Gere o build iOS, envie com `eas submit --platform ios --profile production` ou Transporter, aguarde o processamento em TestFlight, selecione o build na versão correta, preencha metadados, privacidade e exportação de criptografia e envie para revisão.

O `CFBundleShortVersionString` precisa ser maior que a versão já aprovada. Para uma nova versão, altere `version` em `app.json`; o build number é incrementado pelo EAS.

### Google Play

Gere o `.aab`, envie à faixa desejada, preencha classificação, segurança de dados, conteúdo, capturas e notas da versão, revise os alertas de otimização DEX/R8 e publique.

## Atualizações OTA

Alterações apenas em JavaScript podem usar EAS Update:

```sh
eas update --branch production --message "Descrição da atualização"
```

Alterações em Expo SDK, plugins, permissões, câmera, Firebase nativo ou Swift/Kotlin exigem novo build e nova distribuição nas lojas.

## Splash e identidade visual

Depois que o app inicia, a tela de splash usa `system-control/portal.design` para as cores e `system-control/portal.branding.logoUrl` para a logomarca armazenada no Firebase Storage. O splash nativo local continua sendo mantido como fallback, pois é empacotado no build antes de o Firebase estar disponível. Login, cadastro e demais telas consomem a mesma configuração dinâmica.

## Estrutura principal

```text
app.config.js             configuração dinâmica do build
app.json                  versão e defaults do Expo
eas.json                  perfis EAS
.env                      Firebase público do clone atual
flavors/<slug>/            identidade e assets da Câmara
src/config/                consumo da configuração resolvida
services/                  Firebase e integrações
functions/                 backend Firebase
tests/                     validações de configuração
```

## Solução de problemas

**Firebase errado:** confirme `.env`, `extra.firebase.projectId` e reinicie com `npx expo start --clear`.

**Mais de um flavor:** remova flavors que não pertencem ao clone ou use temporariamente `CAMARA=<slug>`.

**Build iOS não aparece:** aguarde o processamento, confirme o Bundle Identifier e verifique se a versão não está fechada. Uma versão já aprovada precisa de novo número.

**Módulo nativo ausente no Expo Go:** use um development build.

**Functions notificam a Câmara errada:** confira `functions/.env.<project-id>`, secrets e projeto selecionado antes do deploy.

## Política de alterações

Correções comuns devem ser feitas neste núcleo e sincronizadas nos clones por Pull Request. Dados de implantação, assets, credenciais, regras específicas e identificadores permanecem no clone correspondente. Nunca commite credenciais privadas.
