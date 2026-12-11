import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { preparePublicClientConfig } from '../scripts/prepare-client-config.mjs';

const defaults = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));

test('public client defaults include HTTPS endpoints but no credentials', () => {
  for (const feature of ['audioTranscription', 'imageOcr']) {
    assert.ok(!defaults[feature]?.defaultAihubmixApiKey, `${feature} contains a default key`);
    assert.ok(defaults[feature]?.baseUrl?.startsWith('https://'), `${feature} lost its endpoint`);
  }
  assert.ok(!defaults.agoraVoice?.appCertificate, 'Agora certificate must not be published');
});

test('frozen Web and Windows checkouts drop credentials without changing server settings', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'cinny-ai-defaults-'));
  try {
    const historical = path.join(directory, 'config.json');
    const source = path.join(directory, 'source.json');
    const dummyKey = 'test-only-key';
    writeFileSync(
      historical,
      JSON.stringify({
        defaultHomeserver: 1,
        homeserverList: ['https://custom.example.org'],
        audioTranscription: { defaultAihubmixApiKey: dummyKey },
        imageOcr: { defaultAihubmixApiKey: dummyKey },
        agoraVoice: { appId: 'public-id', appCertificate: 'test-only-certificate' },
      })
    );
    writeFileSync(source, JSON.stringify({
      ...defaults,
      audioTranscription: { ...defaults.audioTranscription, defaultAihubmixApiKey: dummyKey },
      imageOcr: { ...defaults.imageOcr, defaultAihubmixApiKey: dummyKey },
    }));
    preparePublicClientConfig(historical, source);
    const actual = JSON.parse(readFileSync(historical, 'utf8'));
    assert.deepEqual(actual.homeserverList, ['https://custom.example.org']);
    assert.equal(actual.defaultHomeserver, 1);
    for (const feature of ['audioTranscription', 'imageOcr']) {
      assert.ok(!actual[feature]?.defaultAihubmixApiKey, `${feature} retained a key`);
      assert.deepEqual(actual[feature], defaults[feature]);
    }
    assert.equal(actual.agoraVoice.appId, 'public-id');
    assert.ok(!actual.agoraVoice.appCertificate, 'Agora certificate was retained');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
