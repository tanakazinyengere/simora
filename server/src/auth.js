/**
 * Password hashing and session helpers.
 *
 * Hashing uses PBKDF2-SHA256 through WebCrypto so the same implementation runs
 * on Node (local API) and inside a Cloudflare Worker (deployed API). No native
 * crypto or Node-only buffer APIs are used.
 */

const ITERATIONS = 100_000;
const KEY_LENGTH_BITS = 256;
const encoder = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

const fromHex = (hex) => {
  const pairs = String(hex).match(/../g) || [];
  return new Uint8Array(pairs.map((pair) => Number.parseInt(pair, 16)));
};

async function derive(password, salt, iterations) {
  const key = await subtle().importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return subtle().deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, KEY_LENGTH_BITS);
}

export async function hashPassword(password) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const bits = await derive(String(password), salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${toHex(salt)}$${toHex(bits)}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, iterations, saltHex, hashHex] = String(stored).split('$');
  if (scheme !== 'pbkdf2' || !iterations || !saltHex || !hashHex) return false;
  const candidate = new Uint8Array(await derive(String(password), fromHex(saltHex), Number(iterations)));
  const expected = fromHex(hashHex);
  if (candidate.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) diff |= candidate[i] ^ expected[i];
  return diff === 0;
}

export function sessionToken() {
  return toHex(globalThis.crypto.getRandomValues(new Uint8Array(32)));
}

export function parseCookies(header = '') {
  return header.split(';').reduce((acc, part) => {
    const index = part.indexOf('=');
    if (index > -1) acc[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
    return acc;
  }, {});
}

export function cookieOptions(maxAgeSeconds = 60 * 60 * 24 * 14) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: maxAgeSeconds * 1000,
  };
}
