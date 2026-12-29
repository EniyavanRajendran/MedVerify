'use strict';

const { Contract } = require('fabric-contract-api');

class PatientRecordContract extends Contract {
  constructor() {
    super('PatientRecordContract');
  }

  _txTimestamp(ctx) {
    const ts = ctx.stub.getTxTimestamp();
    const millis = Number(ts.seconds) * 1000 + Math.floor(ts.nanos / 1e6);
    return new Date(millis).toISOString();
  }

  async anchorMerkleRoot(ctx, batchCode, hospitalId, merkleRoot, leafCount) {
    const key = `MERKLE:${batchCode}`;
    const existing = await ctx.stub.getState(key);
    if (existing && existing.length > 0) {
      throw new Error(`Merkle batch ${batchCode} already anchored`);
    }
    const entry = {
      docType: 'MerkleAnchor',
      batchCode,
      hospitalId,
      merkleRoot,
      leafCount: Number(leafCount),
      txId: ctx.stub.getTxID(),
      anchoredAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(entry)));
    return JSON.stringify(entry);
  }

  async verifyMerkleRoot(ctx, batchCode, expectedRoot) {
    const raw = await ctx.stub.getState(`MERKLE:${batchCode}`);
    if (!raw || raw.length === 0) {
      return JSON.stringify({ found: false, verified: false });
    }
    const entry = JSON.parse(raw.toString('utf8'));
    return JSON.stringify({
      found: true,
      verified: entry.merkleRoot.toLowerCase() === String(expectedRoot).toLowerCase(),
      entry
    });
  }

  async recordEHRVersion(ctx, pseudonymousId, recordType, version, recordSha256, hospitalId) {
    const key = `EHR:${pseudonymousId}:${recordType}:v${version}`;
    const existing = await ctx.stub.getState(key);
    if (existing && existing.length > 0) {
      throw new Error(`Append-only violation: ${key} already exists`);
    }
    // Never store plaintext patient records on blockchain: only pseudonymous ID and SHA-256 hash
    const entry = {
      docType: 'EHRHashVersion',
      pseudonymousId,
      recordType,
      version: Number(version),
      recordSha256,
      hospitalId,
      txId: ctx.stub.getTxID(),
      recordedAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(entry)));
    return JSON.stringify(entry);
  }

  async getEHRHash(ctx, pseudonymousId, recordType, version) {
    const raw = await ctx.stub.getState(`EHR:${pseudonymousId}:${recordType}:v${version}`);
    if (!raw || raw.length === 0) {
      return JSON.stringify({ found: false });
    }
    return raw.toString('utf8');
  }

  async grantConsentReference(ctx, pseudonymousId, granteeOrgId, purpose, expiresAt) {
    const key = `CONSENT:${pseudonymousId}:${granteeOrgId}`;
    const entry = {
      docType: 'ConsentReference',
      pseudonymousId,
      granteeOrgId,
      purpose,
      expiresAt,
      status: 'ACTIVE',
      txId: ctx.stub.getTxID(),
      updatedAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(entry)));
    return JSON.stringify(entry);
  }

  async revokeConsentReference(ctx, pseudonymousId, granteeOrgId, reason) {
    const key = `CONSENT:${pseudonymousId}:${granteeOrgId}`;
    const raw = await ctx.stub.getState(key);
    const entry = raw && raw.length ? JSON.parse(raw.toString('utf8')) : { pseudonymousId, granteeOrgId };
    entry.status = 'REVOKED';
    entry.revocationReason = reason;
    entry.txId = ctx.stub.getTxID();
    entry.revokedAt = this._txTimestamp(ctx);
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(entry)));
    return JSON.stringify(entry);
  }

  async recordPurposeBasedAccess(ctx, pseudonymousId, auditorId, purpose, lawfulBasis, consentRef) {
    const txId = ctx.stub.getTxID();
    const key = `AUDIT:${pseudonymousId}:${txId}`;
    const entry = {
      docType: 'PurposeBasedAccessAudit',
      pseudonymousId,
      auditorId,
      purpose,
      lawfulBasis,
      consentRef,
      txId,
      accessedAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(entry)));
    return JSON.stringify(entry);
  }

  async getPatientAuditHistory(ctx, pseudonymousId) {
    const iterator = await ctx.stub.getStateByRange(`AUDIT:${pseudonymousId}:`, `AUDIT:${pseudonymousId}:~`);
    const results = [];
    let res = await iterator.next();
    while (!res.done) {
      results.push(JSON.parse(res.value.value.toString('utf8')));
      res = await iterator.next();
    }
    await iterator.close();
    return JSON.stringify(results);
  }
}

module.exports = PatientRecordContract;
