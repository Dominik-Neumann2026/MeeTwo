import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from '../src/server/totp.ts';
import { signToken, verifySignedToken } from '../src/server/session.ts';

function computeValidTotpCode(secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of cleaned) {
    bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

test('TOTP secret generation, otpauth URI formatting, and verification work end-to-end', () => {
  const secret = generateTotpSecret();
  assert.ok(secret.length >= 16);
  const uri = buildOtpAuthUri('admin@meetwo.local', secret, 'MeeTwo');
  assert.ok(uri.startsWith('otpauth://totp/MeeTwo:'));

  const validCode = computeValidTotpCode(secret);
  assert.equal(verifyTotpCode(secret, validCode), true);
  assert.equal(verifyTotpCode(secret, '000000') && validCode !== '000000', false);
});

test('HMAC session token signs, validates kind, and rejects tampered or expired tokens', () => {
  const token = signToken(
    {
      kind: 'discord_session',
      uid: 'discord:999',
      email: 'user@example.com',
      displayName: 'TestAdmin',
    },
    300
  );

  const verified = verifySignedToken(token, 'discord_session');
  assert.ok(verified);
  assert.equal(verified?.uid, 'discord:999');

  // Wrong token kind rejected
  assert.equal(verifySignedToken(token, 'totp_verified'), null);

  // Tampered signature rejected
  const [body, sig] = token.split('.');
  const tampered = `${body}.${sig.slice(0, -2)}AA`;
  assert.equal(verifySignedToken(tampered, 'discord_session'), null);

  // Expired token rejected
  const expired = signToken({ kind: 'oauth_state', uid: 'init' }, -10);
  assert.equal(verifySignedToken(expired, 'oauth_state'), null);
});
