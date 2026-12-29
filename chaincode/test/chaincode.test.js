import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { DrugContract, PatientRecordContract } = require('../index.js');

function createMockCtx(mspId = 'Org1MSP') {
  const state = new Map();
  const history = new Map();
  let txCounter = 0;

  return {
    state,
    clientIdentity: { getMSPID: () => mspId },
    stub: {
      getTxID: () => `mock-tx-${++txCounter}`,
      getTxTimestamp: () => ({ seconds: Math.floor(Date.now() / 1000), nanos: 0 }),
      async getState(key) {
        return state.has(key) ? Buffer.from(state.get(key)) : Buffer.alloc(0);
      },
      async putState(key, buf) {
        const val = Buffer.from(buf);
        state.set(key, val);
        if (!history.has(key)) history.set(key, []);
        history.get(key).push({ txId: `mock-tx-${txCounter}`, isDelete: false, value: val });
      },
      async getHistoryForKey(key) {
        const list = history.get(key) || [];
        let i = 0;
        return {
          async next() {
            if (i < list.length) return { done: false, value: list[i++] };
            return { done: true };
          },
          async close() {}
        };
      },
      async getStateByRange(start, end) {
        const entries = Array.from(state.entries())
          .filter(([k]) => k >= start && k <= end)
          .map(([, v]) => ({ value: v }));
        let i = 0;
        return {
          async next() {
            if (i < entries.length) return { done: false, value: entries[i++] };
            return { done: true };
          },
          async close() {}
        };
      }
    }
  };
}

describe('Hyperledger Fabric Chaincode: DrugContract & PatientRecordContract', () => {
  it('enforces unit tokenization, duplicate prevention, Ed25519 NFC, Hash PIN, transfer, sale & claim', async () => {
    const contract = new DrugContract();
    const ctx = createMockCtx();

    await contract.createBatch(ctx, 'BCH-001', 'MED-1', 'MFG-1', '2026-01-01', '2028-01-01', '10', '123456');
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const pubHex = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex');
    const pinAnchor = crypto.createHash('sha256').update('secret-pin-1').digest('hex');

    await contract.registerUnit(ctx, 'uuid-1', 'BCH-001', 'MFG-1', 'MediMox', '2028-01-01', pubHex, pinAnchor);
    await expect(
      contract.registerUnit(ctx, 'uuid-1', 'BCH-001', 'MFG-1', 'MediMox', '2028-01-01', pubHex, pinAnchor)
    ).rejects.toThrow(/Duplicate unit UUID/);

    // Ed25519 challenge-response in chaincode
    const sigHex = crypto.sign(null, Buffer.from('nonce-abc', 'utf8'), privateKey).toString('hex');
    const nfcRes = JSON.parse(await contract.verifyNFCChallenge(ctx, 'uuid-1', 'nonce-abc', sigHex));
    expect(nfcRes.verified).toBe(true);

    // Hash-chain PIN one-time consumption
    const pinRes = JSON.parse(await contract.verifyHashChainPIN(ctx, 'uuid-1', pinAnchor));
    expect(pinRes.pinConsumed).toBe(true);
    await expect(contract.verifyHashChainPIN(ctx, 'uuid-1', pinAnchor)).rejects.toThrow(/already consumed/);

    // Transfer -> Receive -> Sold -> Prevent Reuse -> Claim
    await contract.transferUnit(ctx, JSON.stringify(['uuid-1']), 'MFG-1', 'PHM-1', 'PHARMACY', 'SHP-1');
    await contract.receiveShipment(ctx, 'SHP-1', 'PHM-1', JSON.stringify(['uuid-1']));
    await contract.markUnitSold(ctx, 'uuid-1', 'PHM-1', 'RX-1');
    await expect(contract.markUnitSold(ctx, 'uuid-1', 'PHM-1', 'RX-2')).rejects.toThrow(/already SOLD/);
    const claim = JSON.parse(await contract.claimByConsumer(ctx, 'uuid-1', 'CONS-1'));
    expect(claim.claimedByConsumerId).toBe('CONS-1');
  });

  it('anchors Merkle roots, enforces append-only EHR versions, consent & purpose-based audits', async () => {
    const contract = new PatientRecordContract();
    const ctx = createMockCtx();

    await contract.recordEHRVersion(ctx, 'PID-1', 'DIAGNOSIS', '1', 'abc123', 'HOSP-1');
    await expect(
      contract.recordEHRVersion(ctx, 'PID-1', 'DIAGNOSIS', '1', 'abc123', 'HOSP-1')
    ).rejects.toThrow(/Append-only violation/);

    await contract.anchorMerkleRoot(ctx, 'MRK-1', 'HOSP-1', 'deadbeef', '1');
    const v = JSON.parse(await contract.verifyMerkleRoot(ctx, 'MRK-1', 'deadbeef'));
    expect(v.verified).toBe(true);

    await contract.grantConsentReference(ctx, 'PID-1', 'GOV-1', 'Recall Safety', '2027-01-01');
    await contract.recordPurposeBasedAccess(ctx, 'PID-1', 'AUD-1', 'Recall Safety', 'STATUTORY', 'CONSENT-1');
    const auditHistory = JSON.parse(await contract.getPatientAuditHistory(ctx, 'PID-1'));
    expect(auditHistory.length).toBe(1);
    expect(auditHistory[0].purpose).toBe('Recall Safety');
  });
});
