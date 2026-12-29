import crypto from 'crypto';
import { encryptSecret, decryptSecret } from './cryptoService.js';

/**
 * Generates an Ed25519 keypair for NFC secure element / software NFC simulator.
 */
export function generateEd25519NfcKeypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const rawPub = publicKey.export({ type: 'spki', format: 'der' });
  const publicKeyHex = rawPub.subarray(-32).toString('hex');

  return {
    publicKeyHex,
    publicKeyPem,
    encryptedPrivateKeyPem: encryptSecret(privateKeyPem)
  };
}

/**
 * Signs a challenge nonce using an Ed25519 private key (used by NFC simulator).
 */
export function signNfcChallengeWithSimulator(nonceHex, encryptedPrivateKeyPem) {
  const privateKeyPem = decryptSecret(encryptedPrivateKeyPem);
  const privateKey = crypto.createPrivateKey(privateKeyPem);
  const signature = crypto.sign(null, Buffer.from(nonceHex, 'utf8'), privateKey);
  return signature.toString('hex');
}

/**
 * Verifies an Ed25519 challenge-response signature against the registered public key PEM.
 */
export function verifyEd25519ChallengeSignature(nonceHex, signatureHex, publicKeyPem) {
  try {
    const publicKey = crypto.createPublicKey(publicKeyPem);
    const sigBuf = Buffer.from(signatureHex, 'hex');
    return crypto.verify(null, Buffer.from(nonceHex, 'utf8'), publicKey, sigBuf);
  } catch {
    return false;
  }
}
