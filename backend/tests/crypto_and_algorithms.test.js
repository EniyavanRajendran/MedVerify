import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { encryptPatientPayload, decryptPatientPayload } from '../src/services/ehrCryptoService.js';
import { buildMerkleTree, verifyMerkleProof } from '../src/services/merkleService.js';
import {
  generateEd25519NfcKeypair,
  signNfcChallengeWithSimulator,
  verifyEd25519ChallengeSignature
} from '../src/services/nfcService.js';
import { generateHashChain, verifyHashChainPreimage } from '../src/services/hashChainService.js';
import { computeCusumAndEwmaStep, evaluateSlaAndEscrow } from '../src/services/coldChainService.js';
import { runStDbscan, haversineDistanceKm } from '../src/services/stDbscanService.js';

describe('MEDVERIFY Cryptography & Algorithmic Services', () => {
  it('encrypts and decrypts EHR payloads with per-patient HKDF + AES-256-GCM and detects tampering', () => {
    const salt = crypto.randomBytes(16).toString('hex');
    const pseudoId = 'PID-TEST-01';
    const payload = { diagnosis: 'Hypertension', systolic: 135 };

    const { encryptedPayload, recordSha256 } = encryptPatientPayload(payload, salt, pseudoId);
    expect(Buffer.from(encryptedPayload.ivB64, 'base64').length).toBe(12);

    const decrypted = decryptPatientPayload(encryptedPayload, salt, pseudoId, recordSha256);
    expect(decrypted.data).toEqual(payload);

    // Wrong patient ID (AAD / HKDF mismatch) must fail
    expect(() => decryptPatientPayload(encryptedPayload, salt, 'PID-OTHER')).toThrow();
  });

  it('builds SHA-256 Merkle trees and verifies inclusion proofs', () => {
    const leaves = ['a'.repeat(64), 'b'.repeat(64), 'c'.repeat(64)];
    const tree = buildMerkleTree(leaves);
    expect(verifyMerkleProof(leaves[1], tree.proofs[1], tree.root)).toBe(true);
    expect(verifyMerkleProof('f'.repeat(64), tree.proofs[1], tree.root)).toBe(false);
  });

  it('verifies Ed25519 NFC signatures and rejects tampered nonces/signatures', () => {
    const keys = generateEd25519NfcKeypair();
    const sig = signNfcChallengeWithSimulator('nonce-1234', keys.encryptedPrivateKeyPem);
    expect(verifyEd25519ChallengeSignature('nonce-1234', sig, keys.publicKeyPem)).toBe(true);
    expect(verifyEd25519ChallengeSignature('nonce-tampered', sig, keys.publicKeyPem)).toBe(false);
  });

  it('validates SHA-256 hash-chain scratch PIN pre-image', () => {
    const hc = generateHashChain(5);
    expect(verifyHashChainPreimage(hc.scratchPin, hc.anchorHashHex)).toBe(true);
    expect(verifyHashChainPreimage('wrong-pin', hc.anchorHashHex)).toBe(false);
  });

  it('filters brief cold-chain spikes and catches sustained CUSUM/EWMA drift + slashes escrow', () => {
    // Brief single spike
    const spike = computeCusumAndEwmaStep({
      readingTemp: 9.2,
      readingHumidity: 50,
      minTempC: 2,
      maxTempC: 8,
      prevEwmaTemp: 5.0,
      recentRawTemps: [5.0, 5.1]
    });
    expect(spike.isBriefSpike).toBe(true);
    expect(spike.isSustainedBreach).toBe(false);

    // Sustained warm drift
    let cPos = 0;
    let ewma = 5.0;
    let last;
    for (let i = 0; i < 6; i++) {
      last = computeCusumAndEwmaStep({
        readingTemp: 11.5,
        readingHumidity: 52,
        minTempC: 2,
        maxTempC: 8,
        prevCusumPos: cPos,
        prevEwmaTemp: ewma,
        recentRawTemps: [11.5]
      });
      cPos = last.cusumPos;
      ewma = last.ewmaTemp;
    }
    expect(last.isSustainedBreach).toBe(true);

    const settlement = evaluateSlaAndEscrow({ totalReadings: 10, sustainedBreaches: 6, lockedAmount: 10000 });
    expect(settlement.status).toBe('SLASHED');
    expect(settlement.slashedAmount).toBe(10000);
  });

  it('clusters spatio-temporal anomalies with Haversine ST-DBSCAN and isolates distant noise', () => {
    const baseTime = Date.now();
    const pts = [
      { id: '1', lat: 11.341, lng: 77.717, timestamp: baseTime },
      { id: '2', lat: 11.345, lng: 77.721, timestamp: baseTime + 3600_000 },
      { id: '3', lat: 11.339, lng: 77.713, timestamp: baseTime + 7200_000 },
      { id: '4', lat: 13.082, lng: 80.270, timestamp: baseTime } // Chennai > 300 km away
    ];
    expect(haversineDistanceKm(11.341, 77.717, 13.082, 80.27)).toBeGreaterThan(300);

    const res = runStDbscan(pts, { eps1Km: 15, eps2Hours: 24, minPts: 3 });
    expect(res.clusterCount).toBe(1);
    expect(res.noiseCount).toBe(1);
    expect(res.clusters[0].pointCount).toBe(3);
  });
});
