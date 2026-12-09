#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function printUsage() {
  console.log(`Atualiza o nome e o ícone nativo do app no flavor selecionado.

Uso:
  npm run app:identity -- --name "Câmara Municipal de Exemplo" --icon ./identidade/icone-1024.png

Opções:
  --name <texto>       Nome exibido no iOS e Android.
  --icon <arquivo>     Ícone PNG quadrado, com no mínimo 1024 x 1024 pixels.
  --flavor <slug>      Flavor a atualizar. Padrão: CAMARA ou flavor único.
  --dry-run            Valida e mostra as alterações sem gravar arquivos.
  --help               Mostra esta ajuda.

Após executar, gere e distribua um novo build nativo para aplicar o nome e o ícone.`);
}

function parseArgs(args) {
  const options = { dryRun: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (!['--name', '--icon', '--flavor'].includes(arg)) {
      throw new Error(`Opção desconhecida: ${arg}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) {
      throw new Error(`Informe um valor para ${arg}.`);
    }
    const key = arg.slice(2);
    options[key] = value;
    index += 1;
  }
  return options;
}

function getConfiguredFlavor(requestedFlavor) {
  const flavorsDir = path.join(projectRoot, 'flavors');
  const configured = fs.readdirSync(flavorsDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .filter(entry => fs.existsSync(path.join(flavorsDir, entry.name, 'config.json')))
    .map(entry => entry.name);
  const flavor = requestedFlavor || process.env.CAMARA ||
    (configured.length === 1 ? configured[0] : undefined);
  if (!flavor) {
    throw new Error('Há mais de um flavor. Informe --flavor <slug> ou defina CAMARA.');
  }
  if (!/^[a-z0-9-]+$/.test(flavor) || !configured.includes(flavor)) {
    throw new Error(`Flavor inválido ou não configurado: ${flavor}`);
  }
  return flavor;
}

function readPngDimensions(filePath) {
  const header = Buffer.alloc(24);
  const descriptor = fs.openSync(filePath, 'r');
  try {
    const bytesRead = fs.readSync(descriptor, header, 0, header.length, 0);
    const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (bytesRead < 24 || !header.subarray(0, 8).equals(pngSignature) ||
        header.toString('ascii', 12, 16) !== 'IHDR') {
      throw new Error('O ícone precisa ser um arquivo PNG válido.');
    }
  } finally {
    fs.closeSync(descriptor);
  }
  return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return;
  }
  if (!options.name?.trim()) throw new Error('Informe --name com o nome do app.');
  if (!options.icon) throw new Error('Informe --icon com o PNG do novo ícone.');

  const flavor = getConfiguredFlavor(options.flavor);
  const configPath = path.join(projectRoot, 'flavors', flavor, 'config.json');
  const tenant = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const sourceIcon = path.resolve(process.cwd(), options.icon);
  if (!fs.existsSync(sourceIcon) || !fs.statSync(sourceIcon).isFile()) {
    throw new Error(`Arquivo de ícone não encontrado: ${sourceIcon}`);
  }
  const { width, height } = readPngDimensions(sourceIcon);
  if (width !== height || width < 1024) {
    throw new Error(`O ícone precisa ser quadrado e ter pelo menos 1024 x 1024 pixels. Recebido: ${width} x ${height}.`);
  }

  const iconRelativePath = `./flavors/${flavor}/assets/app-icon.png`;
  const iconDestination = path.join(projectRoot, iconRelativePath);
  tenant.name = options.name.trim();
  tenant.assets = { ...tenant.assets, icon: iconRelativePath };
  tenant.android = {
    ...tenant.android,
    adaptiveIcon: {
      ...tenant.android?.adaptiveIcon,
      foregroundImage: iconRelativePath,
      backgroundImage: iconRelativePath,
      monochromeImage: iconRelativePath,
    },
  };

  console.log(`Flavor: ${flavor}`);
  console.log(`Nome: ${tenant.name}`);
  console.log(`Ícone: ${iconDestination}`);
  if (options.dryRun) {
    console.log('Prévia concluída; nenhum arquivo foi alterado.');
    return;
  }

  fs.mkdirSync(path.dirname(iconDestination), { recursive: true });
  fs.copyFileSync(sourceIcon, iconDestination);
  fs.writeFileSync(configPath, `${JSON.stringify(tenant, null, 2)}\n`);
  console.log('Identidade salva. Gere e distribua um novo build nativo para aplicá-la.');
}

try {
  main();
} catch (error) {
  console.error(`Erro: ${error.message}`);
  process.exitCode = 1;
}
