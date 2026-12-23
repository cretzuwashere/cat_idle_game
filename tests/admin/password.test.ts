import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { check, derive } from '../../src/admin/password.ts';

test('PBKDF2-SHA256 gives the published test vector (RFC 7914, 11)', async () => {
  const salt = [...'salt'].map((c) => c.charCodeAt(0).toString(16)).join('');
  expect(await derive('passwd', salt, 1)).toBe('55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc');
});

test('a wrong password is refused', async () => {
  for (const x of ['', 'admin', 'password']) expect(await check(x)).toBe(false);
});

const file = new URL('../../.private/admin-password.txt', import.meta.url);
const secret = process.env.ADMIN_PASSWORD ?? (existsSync(file) ? readFileSync(file, 'utf8') : '');
// compared as booleans: a failure must not print the password
test.skipIf(!secret)('the password of the owner is accepted, also typed on a phone', async () => {
  const p = secret.trim();
  expect(await check(p)).toBe(true);
  expect(await check(` ${p[0]!.toUpperCase()}${p.slice(1).replaceAll('-', ' ')} `)).toBe(true);
  expect(await check(p.slice(1))).toBe(false);
});
