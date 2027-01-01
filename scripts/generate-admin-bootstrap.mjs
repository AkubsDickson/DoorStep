#!/usr/bin/env node
/**
 * Local CLI helper to generate bootstrap super_admin credentials for Railway Variables.
 * Usage: node scripts/generate-admin-bootstrap.mjs admin@doorstep.gh "YourStrongPassword!"
 * NEVER commit the output or paste it into chat.
 */
import { randomBytes, scryptSync } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

const [, , email, password] = process.argv;
if (!email || !password || password.length < 12) {
  console.error(
    'Usage: node scripts/generate-admin-bootstrap.mjs <admin-email> "<password-at-least-12-chars>"',
  );
  process.exit(1);
}

const salt = randomBytes(16).toString('hex');
const derived = scryptSync(password, salt, 64).toString('hex');
const passwordHash = `scrypt$${salt}$${derived}`;
const totpSecret = encodeBase32(randomBytes(20));
const otpAuthUri = `otpauth://totp/${encodeURIComponent(`Doorstep:${email}`)}?secret=${totpSecret}&issuer=Doorstep&algorithm=SHA1&digits=6&period=30`;

console.log('\nCopy these values directly into Railway Variables (NEVER commit or paste in chat):\n');
console.log(`ADMIN_BOOTSTRAP_EMAIL=${email}`);
console.log(`ADMIN_BOOTSTRAP_PASSWORD_HASH=${passwordHash}`);
console.log(`ADMIN_BOOTSTRAP_TOTP_SECRET=${totpSecret}`);
console.log(`\nAdd this TOTP URI to Google Authenticator / 1Password / Authy:\n${otpAuthUri}\n`);
