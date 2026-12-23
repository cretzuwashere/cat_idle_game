// Only salt and hash are public. The password itself is in .private/admin-password.txt of the owner (git-ignored).
// This keeps curious players out; it is no security boundary, the whole game runs in the browser.
const ITERATIONS = 600_000;
const SALT = '58356fe4e1764b01016bed4a07700b53';
const HASH = 'fa5b987b47bbe8152be110ec5ef9cd42aec66330b9f304a4880913262ca1e3d8';

const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g)!, (h) => parseInt(h, 16));

export async function derive(password: string, salt: string, iterations = ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations }, key, 256));
}
/** Browsers have no crypto.subtle on plain http (a phone on the home network): use the published page. */
export const canCheck = (): boolean => !!globalThis.crypto?.subtle;
/** Spaces around it, capitals and spaces instead of dashes are forgiven: it is typed on phones. */
export const check = async (password: string): Promise<boolean> => (await derive(password.trim().toLowerCase().replace(/\s+/g, '-'), SALT)) === HASH;
