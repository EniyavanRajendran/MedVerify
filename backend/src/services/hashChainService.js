import crypto from 'crypto';
import { encryptSecret, decryptSecret } from './cryptoService.js';

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Generates an N-step SHA-256 hash chain from a random 128-bit seed.
 * scratchPin (H^1) or step-by-step pre-images are revealed under the scratch-off coating;
 * anchorHash (H^N(seed)) is stored on-chain and in MongoDB.
 */
export function generateHashChain(chainLength = 5) {
  const seedHex = crypto.randomBytes(16).toString('hex');
  const chain = [seedHex];
  let current = seedHex;
  for (let i = 1; i <= chainLength; i++) {
    current = sha256(current);
    chain.push(current);
  }
  const anchorHashHex = chain[chainLength];
  // The scratch PIN printed on the medicine pack is the pre-image just before the anchor
  // (or human-readable uppercase hex token derived cleanly from chain[chainLength - 1]).
  const scratchPin = chain[chainLength - 1];

  return {
    chainLength,
    anchorHashHex,
    scratchPin,
    encryptedSeedHex: encryptSecret(seedHex),
    chain
  };
}

/**
 * Verifies a submitted scratch PIN against the current hash-chain anchor.
 * Returns { valid, nextAnchorHash } if SHA-256(pin) === currentAnchorHash.
 */
export function verifyHashChainPreimage(submittedPin, currentAnchorHashHex) {
  if (!submittedPin || !currentAnchorHashHex) return false;
  const candidateHash = sha256(String(submittedPin).trim());
  return candidateHash.toLowerCase() === currentAnchorHashHex.toLowerCase();
}

export function deriveScratchPinFromEncryptedSeed(encryptedSeedHex, index) {
  const seed = decryptSecret(encryptedSeedHex);
  let cur = seed;
  for (let i = 0; i < index; i++) {
    cur = sha256(cur);
  }
  return cur;
}
