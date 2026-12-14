import type {
  BudgetEncryptedPayload,
  EncryptedEnvelope,
  HabitEncryptedPayload,
  SavingsJarEncryptedPayload,
  TaskEncryptedPayload,
  TransactionEncryptedPayload,
} from '@/types';

export interface LocalKeyBundle {
  userUuid: string;
  recoveryCode: string;
  aesKeyJwk: JsonWebKey;
  ecdsaPublicPem: string;
  ecdsaPublicJwk: JsonWebKey;
  ecdsaPrivateJwk: JsonWebKey;
}

const KEY_BUNDLE_STORAGE_KEY = 'planape-e2ee-keys-v2';

export function safeRandomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function assertCryptoSubtle(): SubtleCrypto {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable. Please use HTTPS or localhost.');
  }
  return window.crypto.subtle;
}

export function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const sanitized = base64.replace(/\s+/g, '');
  let binary: string;
  try {
    binary = atob(sanitized);
  } catch {
    throw new Error('Invalid base64 encrypted payload.');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Converts a Web Crypto IEEE P1363 ECDSA signature (r || s) into ASN.1 DER format
 * so PHP openssl_verify(..., OPENSSL_ALGO_SHA256) validates it directly.
 */
export function ieeeP1363ToAsn1Der(signature: Uint8Array): Uint8Array {
  if (signature.length === 0 || signature.length % 2 !== 0) {
    throw new Error('Invalid IEEE P1363 ECDSA signature length.');
  }
  const half = signature.length / 2;
  const encodeInteger = (raw: Uint8Array): Uint8Array => {
    let start = 0;
    while (start < raw.length - 1 && raw[start] === 0) {
      start += 1;
    }
    const trimmed = raw.subarray(start);
    const needsPadding = (trimmed[0] & 0x80) !== 0;
    const out = new Uint8Array(2 + trimmed.length + (needsPadding ? 1 : 0));
    out[0] = 0x02;
    out[1] = trimmed.length + (needsPadding ? 1 : 0);
    if (needsPadding) {
      out[2] = 0x00;
      out.set(trimmed, 3);
    } else {
      out.set(trimmed, 2);
    }
    return out;
  };

  const rDer = encodeInteger(signature.subarray(0, half));
  const sDer = encodeInteger(signature.subarray(half));
  const seqLen = rDer.length + sDer.length;

  const header = seqLen < 128 ? new Uint8Array([0x30, seqLen]) : new Uint8Array([0x30, 0x81, seqLen]);
  const der = new Uint8Array(header.length + seqLen);
  der.set(header, 0);
  der.set(rDer, header.length);
  der.set(sDer, header.length + rDer.length);
  return der;
}

export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}-${chars.slice(12, 16).join('')}`;
}

export async function generateAesDataKey(): Promise<JsonWebKey> {
  const subtle = assertCryptoSubtle();
  const key = await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
  return subtle.exportKey('jwk', key);
}

export async function importAesKeyFromJwk(jwk: JsonWebKey): Promise<CryptoKey> {
  const subtle = assertCryptoSubtle();
  return subtle.importKey('jwk', jwk, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function generateIdentityKeyPair(): Promise<{
  publicPem: string;
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}> {
  const subtle = assertCryptoSubtle();
  const keyPair = await subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );

  const spki = await subtle.exportKey('spki', keyPair.publicKey);
  const base64 = arrayBufferToBase64(spki);
  const wrapped = base64.match(/.{1,64}/g)?.join('\n') ?? base64;
  const publicPem = `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;

  const publicJwk = await subtle.exportKey('jwk', keyPair.publicKey);
  const privateJwk = await subtle.exportKey('jwk', keyPair.privateKey);

  return { publicPem, publicJwk, privateJwk };
}

export async function signChallengeWithPrivateKey(
  challenge: string,
  privateJwk: JsonWebKey,
): Promise<string> {
  const subtle = assertCryptoSubtle();
  const privateKey = await subtle.importKey(
    'jwk',
    privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const encoded = new TextEncoder().encode(challenge);
  const rawSig = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, encoded);
  const derSig = ieeeP1363ToAsn1Der(new Uint8Array(rawSig));
  return arrayBufferToBase64(derSig);
}

export function getStoredKeyBundle(): LocalKeyBundle | null {
  try {
    const raw = localStorage.getItem(KEY_BUNDLE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalKeyBundle;
    if (!parsed?.aesKeyJwk || !parsed?.ecdsaPrivateJwk || !parsed?.ecdsaPublicPem) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveKeyBundle(bundle: LocalKeyBundle): void {
  try {
    localStorage.setItem(KEY_BUNDLE_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    throw new Error('Unable to save encryption keys in browser storage.');
  }
}

export function clearKeyBundle(): void {
  try {
    localStorage.removeItem(KEY_BUNDLE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function validateKeyBundleMaterials(params: {
  aesKeyJwk: JsonWebKey;
  ecdsaPrivateJwk: JsonWebKey;
}): Promise<void> {
  const subtle = assertCryptoSubtle();
  await importAesKeyFromJwk(params.aesKeyJwk);
  await subtle.importKey(
    'jwk',
    params.ecdsaPrivateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
}

export async function ensureLocalKeyBundle(userUuid?: string): Promise<LocalKeyBundle> {
  const existing = getStoredKeyBundle();
  if (existing) {
    if (userUuid && existing.userUuid !== userUuid) {
      const updated = { ...existing, userUuid };
      saveKeyBundle(updated);
      return updated;
    }
    return existing;
  }

  const [aesKeyJwk, identity] = await Promise.all([
    generateAesDataKey(),
    generateIdentityKeyPair(),
  ]);

  const bundle: LocalKeyBundle = {
    userUuid: userUuid || safeRandomUuid(),
    recoveryCode: generateRecoveryCode(),
    aesKeyJwk,
    ecdsaPublicPem: identity.publicPem,
    ecdsaPublicJwk: identity.publicJwk,
    ecdsaPrivateJwk: identity.privateJwk,
  };
  saveKeyBundle(bundle);
  return bundle;
}

export async function encryptJsonPayload<T>(
  data: T,
  aesKeyJwk?: JsonWebKey,
): Promise<EncryptedEnvelope> {
  const subtle = assertCryptoSubtle();
  const jwk = aesKeyJwk ?? (await ensureLocalKeyBundle()).aesKeyJwk;
  const key = await importAesKeyFromJwk(jwk);
  const iv = new Uint8Array(12);
  window.crypto.getRandomValues(iv);
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    ciphertext: arrayBufferToBase64(encrypted),
    encryption_iv: arrayBufferToBase64(iv),
  };
}

export async function decryptJsonPayload<T>(
  envelope: EncryptedEnvelope,
  aesKeyJwk?: JsonWebKey,
): Promise<T> {
  if (!envelope?.ciphertext || !envelope?.encryption_iv) {
    throw new Error('Missing ciphertext or IV in encrypted envelope.');
  }
  const subtle = assertCryptoSubtle();
  const jwk = aesKeyJwk ?? (await ensureLocalKeyBundle()).aesKeyJwk;
  const key = await importAesKeyFromJwk(jwk);
  const iv = base64ToUint8Array(envelope.encryption_iv);
  const ciphertext = base64ToUint8Array(envelope.ciphertext);
  let decrypted: ArrayBuffer;
  try {
    decrypted = await subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ciphertext),
    );
  } catch {
    throw new Error('Decryption failed: AES key mismatch or corrupted encrypted payload.');
  }
  const jsonText = new TextDecoder().decode(decrypted);
  return JSON.parse(jsonText) as T;
}

export const encryptTaskPayload = (payload: TaskEncryptedPayload, jwk?: JsonWebKey) =>
  encryptJsonPayload(payload, jwk);

export const decryptTaskPayload = (envelope: EncryptedEnvelope, jwk?: JsonWebKey) =>
  decryptJsonPayload<TaskEncryptedPayload>(envelope, jwk);

export const encryptHabitPayload = (payload: HabitEncryptedPayload, jwk?: JsonWebKey) =>
  encryptJsonPayload(payload, jwk);

export const decryptHabitPayload = (envelope: EncryptedEnvelope, jwk?: JsonWebKey) =>
  decryptJsonPayload<HabitEncryptedPayload>(envelope, jwk);

export const encryptTransactionPayload = (
  payload: TransactionEncryptedPayload,
  jwk?: JsonWebKey,
) => encryptJsonPayload(payload, jwk);

export const decryptTransactionPayload = (envelope: EncryptedEnvelope, jwk?: JsonWebKey) =>
  decryptJsonPayload<TransactionEncryptedPayload>(envelope, jwk);

export const encryptBudgetPayload = (payload: BudgetEncryptedPayload, jwk?: JsonWebKey) =>
  encryptJsonPayload(payload, jwk);

export const decryptBudgetPayload = (envelope: EncryptedEnvelope, jwk?: JsonWebKey) =>
  decryptJsonPayload<BudgetEncryptedPayload>(envelope, jwk);

export const encryptSavingsJarPayload = (
  payload: SavingsJarEncryptedPayload,
  jwk?: JsonWebKey,
) => encryptJsonPayload(payload, jwk);

export const decryptSavingsJarPayload = (envelope: EncryptedEnvelope, jwk?: JsonWebKey) =>
  decryptJsonPayload<SavingsJarEncryptedPayload>(envelope, jwk);
