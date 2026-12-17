const test = require('node:test');
const assert = require('node:assert/strict');
const base = require('../app.json').expo;

test('uses Aracoiaba branding and Firebase without inheriting matrix tenant IDs', () => {
  const original = process.env.CAMARA;
  process.env.CAMARA = 'aracoiaba';
  try {
    const resolve = require('../app.config');
    const result = resolve({ config: structuredClone(base) });
    assert.equal(result.name, 'CM Aracoiaba');
    assert.equal(result.ios.infoPlist.CFBundleDisplayName, 'CM Aracoiaba');
    assert.equal(result.ios.bundleIdentifier, 'com.cmaracoiaba.blu');
    assert.equal(result.android.package, 'com.cmaracoiaba.blu');
    assert.equal(result.extra.firebase.projectId, 'cm-aracoiaba');
    assert.equal(result.extra.firebase.authDomain, 'cm-aracoiaba.firebaseapp.com');
    assert.equal(result.extra.flavorId, 'aracoiaba');
    assert.equal(result.extra.eas.projectId, undefined);
    assert.match(result.extra.videosEndpoint, /southamerica-east1-cm-aracoiaba/);
    assert.equal(result.ios.googleServicesFile, undefined);
    assert.equal(result.android.googleServicesFile, undefined);
  } finally {
    if (original === undefined) delete process.env.CAMARA;
    else process.env.CAMARA = original;
  }
});

test('uses the Paraipaba flavor selected in the local environment', () => {
  const original = process.env.CAMARA;
  delete process.env.CAMARA;
  try {
    const resolve = require('../app.config');
    const result = resolve({ config: structuredClone(base) });
    assert.equal(result.extra.flavorId, 'paraipaba');
    assert.equal(result.extra.firebase.projectId, 'blu-app-camara');
  } finally {
    if (original === undefined) delete process.env.CAMARA;
    else process.env.CAMARA = original;
  }
});

test('accepts Firebase and region variables with the Portal REACT_APP prefix', () => {
  const keys = [
    'CAMARA',
    'REACT_APP_FIREBASE_PROJECT_ID',
    'REACT_APP_FIREBASE_FUNCTIONS_REGION',
    'REACT_APP_FIREBASE_YOUTUBE_FUNCTIONS_REGION',
  ];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  process.env.CAMARA = 'aracoiaba';
  process.env.REACT_APP_FIREBASE_PROJECT_ID = 'portal-project-test';
  process.env.REACT_APP_FIREBASE_FUNCTIONS_REGION = 'northamerica-northeast1';
  process.env.REACT_APP_FIREBASE_YOUTUBE_FUNCTIONS_REGION = 'southamerica-east1';
  try {
    const resolve = require('../app.config');
    const result = resolve({ config: structuredClone(base) });
    assert.equal(result.extra.firebase.projectId, 'portal-project-test');
    assert.equal(result.extra.functionsRegion, 'northamerica-northeast1');
    assert.match(result.extra.videosEndpoint, /^https:\/\/southamerica-east1-portal-project-test\./);
  } finally {
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  }
});

test('unknown or invalid chambers never fall back to Araçoiaba', () => {
  const original = process.env.CAMARA;
  try {
    const resolve = require('../app.config');
    for (const chamber of ['nao-configurada', '../aracoiaba']) {
      process.env.CAMARA = chamber;
      assert.throws(() => resolve({ config: structuredClone(base) }));
    }
  } finally {
    if (original === undefined) delete process.env.CAMARA;
    else process.env.CAMARA = original;
  }
});
