import test from 'node:test';
import assert from 'node:assert/strict';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth';

test('extractBearerToken extracts Bearer JWT and rejects invalid headers', () => {
  assert.equal(extractBearerToken('Bearer header.payload.sig'), 'header.payload.sig');
  assert.equal(extractBearerToken('bearer mytoken'), 'mytoken');
  assert.equal(extractBearerToken('Basic abc'), null);
  assert.equal(extractBearerToken(undefined), null);
});

test('verifyFirebaseIdToken rejects malformed or unsigned tokens', async () => {
  await assert.rejects(() => verifyFirebaseIdToken('not-a-jwt'), /Malformed Firebase ID token/);

  const fakeHeader = Buffer.from(JSON.stringify({ alg: 'HS256', kid: 'k1' })).toString('base64url');
  const fakePayload = Buffer.from(JSON.stringify({ sub: 'u1', exp: 9999999999 })).toString('base64url');
  await assert.rejects(
    () => verifyFirebaseIdToken(`${fakeHeader}.${fakePayload}.sig`),
    /Invalid token algorithm/,
  );
});
