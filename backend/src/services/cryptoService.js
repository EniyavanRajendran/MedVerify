import crypto from 'crypto';
import { env } from '../config/env.js';

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function hmacSha256Hex(key, input) {
  return crypto.createHmac('sha256', key).update(input).digest('hex');
}

export function randomHex(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Symmetric AES-256-GCM helper for protecting server-stored secrets (e.g. TOTP secrets, simulator keys).
 */
export function encryptSecret(plaintext, keyHex = env.mfaEncryptionKeyHex) {
  const key = Buffer.from(keyHex, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
}

export function decryptSecret(packed, keyHex = env.mfaEncryptionKeyHex) {
  const [ivHex, tagHex, ctHex] = String(packed).split(':');
  if (!ivHex || !tagHex || !ctHex) {
    throw new Error('Malformed encrypted secret envelope');
  }
  const key = Buffer.from(keyHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(ctHex, 'hex')),
    decipher.final()
  ]);
  return plain.toString('utf8');
}
