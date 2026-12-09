const test = require('node:test');
const assert = require('node:assert/strict');
const base = require('../app.json').expo;

test('preserves released Paraipaba identifiers and isolates update project', () => {
  const original = process.env.CAMARA;
  process.env.CAMARA = 'paraipaba';
  try {
    const resolve = require('../app.config');
    const result = resolve({ config: structuredClone(base) });
    assert.equal(result.ios.bundleIdentifier, 'com.bluappcmparaipaba');
    assert.equal(result.android.package, 'com.blutecnologias.appcamara');
    assert.equal(result.extra.firebase.projectId, 'blu-app-camara');
    assert.equal(result.updates.url, 'https://u.expo.dev/' + result.extra.eas.projectId);
    assert.equal(result.extra.flavorId, 'paraipaba');
    assert.equal(result.version, base.version);
    assert.match(result.extra.videosEndpoint, /southamerica-east1-blu-app-camara/);
  } finally {
    if (original === undefined) delete process.env.CAMARA;
    else process.env.CAMARA = original;
  }
});

test('selects the only configured flavor without CAMARA', () => {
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
  process.env.CAMARA = 'paraipaba';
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

test('unknown or invalid chambers never fall back to Paraipaba', () => {
  const original = process.env.CAMARA;
  try {
    const resolve = require('../app.config');
    for (const chamber of ['nao-configurada', '../paraipaba']) {
      process.env.CAMARA = chamber;
      assert.throws(() => resolve({ config: structuredClone(base) }));
    }
  } finally {
    if (original === undefined) delete process.env.CAMARA;
    else process.env.CAMARA = original;
  }
});
