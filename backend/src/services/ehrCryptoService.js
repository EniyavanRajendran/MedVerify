import crypto from 'crypto';
import { env } from '../config/env.js';

function getMasterKeyBuffer() {
  const buf = Buffer.from(env.ehrMasterKeyHex, 'hex');
  if (buf.length !== 32) {
    throw new Error('EHR_MASTER_KEY_HEX must be exactly 32 bytes (64 hex chars)');
  }
  return buf;
}

/**
 * Derives a unique 256-bit patient-scoped key using HKDF-SHA256.
 * Plaintext patient keys are never persisted.
 */
export function derivePatientKey(patientSaltHex, pseudonymousId, infoContext = 'medverify-ehr-v1') {
  const ikm = getMasterKeyBuffer();
  const salt = Buffer.from(patientSaltHex, 'hex');
  const info = Buffer.from(`${infoContext}:${pseudonymousId}`, 'utf8');
  return Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, 32));
}

/**
 * Encrypts a clinical payload using AES-256-GCM with a random 12-byte IV.
 * Returns ciphertext, IV, authentication tag, and SHA-256 digest of canonical plaintext.
 */
export function encryptPatientPayload(payloadObject, patientSaltHex, pseudonymousId, hkdfInfo = 'medverify-ehr-v1') {
  const key = derivePatientKey(patientSaltHex, pseudonymousId, hkdfInfo);
  const iv = crypto.randomBytes(12);
  const canonicalJson = JSON.stringify(payloadObject);
  const recordSha256 = crypto.createHash('sha256').update(canonicalJson, 'utf8').digest('hex');

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(`${pseudonymousId}:${hkdfInfo}`, 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(canonicalJson, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedPayload: {
      ciphertextB64: ciphertext.toString('base64'),
      ivB64: iv.toString('base64'),
      authTagB64: authTag.toString('base64'),
      hkdfInfo,
      alg: 'AES-256-GCM'
    },
    recordSha256
  };
}

/**
 * Decrypts an AES-256-GCM clinical payload and verifies its authentication tag and SHA-256 hash.
 */
export function decryptPatientPayload(encryptedPayload, patientSaltHex, pseudonymousId, expectedSha256 = null) {
  const hkdfInfo = encryptedPayload.hkdfInfo || 'medverify-ehr-v1';
  const key = derivePatientKey(patientSaltHex, pseudonymousId, hkdfInfo);
  const iv = Buffer.from(encryptedPayload.ivB64, 'base64');
  const authTag = Buffer.from(encryptedPayload.authTagB64, 'base64');
  const ciphertext = Buffer.from(encryptedPayload.ciphertextB64, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(`${pseudonymousId}:${hkdfInfo}`, 'utf8'));
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  const computedSha256 = crypto.createHash('sha256').update(plaintext, 'utf8').digest('hex');

  if (expectedSha256 && computedSha256 !== expectedSha256) {
    throw new Error('EHR integrity verification failed: SHA-256 mismatch');
  }

  return {
    data: JSON.parse(plaintext),
    computedSha256
  };
}
