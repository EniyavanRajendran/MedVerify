'use strict';

const { Contract } = require('fabric-contract-api');
const crypto = require('crypto');

class DrugContract extends Contract {
  constructor() {
    super('DrugContract');
  }

  _requireNonEmpty(val, name) {
    if (!val || String(val).trim() === '') {
      throw new Error(`${name} must be a non-empty string`);
    }
  }

  _txTimestamp(ctx) {
    const ts = ctx.stub.getTxTimestamp();
    const millis = Number(ts.seconds) * 1000 + Math.floor(ts.nanos / 1e6);
    return new Date(millis).toISOString();
  }

  async createBatch(
    ctx,
    batchNumber,
    medicineId,
    manufacturerId,
    manufactureDate,
    expiryDate,
    plannedQuantity,
    poseidonCommitment
  ) {
    this._requireNonEmpty(batchNumber, 'batchNumber');
    const key = `BATCH:${batchNumber}`;
    const existing = await ctx.stub.getState(key);
    if (existing && existing.length > 0) {
      throw new Error(`Batch ${batchNumber} already exists on ledger`);
    }

    const batch = {
      docType: 'Batch',
      batchNumber,
      medicineId,
      manufacturerId,
      manufactureDate,
      expiryDate,
      plannedQuantity: Number(plannedQuantity),
      poseidonCommitment,
      zkpVerified: false,
      isRecalled: false,
      createdByMsp: ctx.clientIdentity.getMSPID(),
      txId: ctx.stub.getTxID(),
      createdAt: this._txTimestamp(ctx)
    };

    await ctx.stub.putState(key, Buffer.from(JSON.stringify(batch)));
    return JSON.stringify(batch);
  }

  async registerUnit(
    ctx,
    unitUuid,
    batchNumber,
    manufacturerId,
    medicineName,
    expiryDate,
    nfcPublicKeyHex,
    hashChainAnchorHex
  ) {
    this._requireNonEmpty(unitUuid, 'unitUuid');
    const key = `UNIT:${unitUuid}`;
    const existing = await ctx.stub.getState(key);
    if (existing && existing.length > 0) {
      throw new Error(`Duplicate unit UUID rejected: ${unitUuid}`);
    }

    const unit = {
      docType: 'MedicineUnit',
      uuid: unitUuid,
      batchNumber,
      manufacturerId,
      medicineName,
      expiryDate,
      currentOwnerId: manufacturerId,
      status: 'MANUFACTURED',
      isRecalled: false,
      nfcPublicKeyHex: nfcPublicKeyHex || '',
      hashChainAnchorHex: hashChainAnchorHex || '',
      pinConsumed: false,
      claimedByConsumerId: '',
      ownershipHistory: [
        {
          ownerId: manufacturerId,
          action: 'UNIT_REGISTERED',
          txId: ctx.stub.getTxID(),
          timestamp: this._txTimestamp(ctx)
        }
      ]
    };

    await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    return JSON.stringify(unit);
  }

  async verifyUnit(ctx, unitUuid) {
    const raw = await ctx.stub.getState(`UNIT:${unitUuid}`);
    if (!raw || raw.length === 0) {
      return JSON.stringify({ found: false, verdict: 'INVALID', uuid: unitUuid });
    }
    const unit = JSON.parse(raw.toString('utf8'));
    return JSON.stringify({ found: true, unit });
  }

  async transferUnit(ctx, unitUuidsJson, fromOwnerId, toOwnerId, toRole, shipmentNumber) {
    const unitUuids = JSON.parse(unitUuidsJson);
    const ts = this._txTimestamp(ctx);
    const txId = ctx.stub.getTxID();

    for (const uuid of unitUuids) {
      const key = `UNIT:${uuid}`;
      const raw = await ctx.stub.getState(key);
      if (!raw || raw.length === 0) {
        throw new Error(`Unit ${uuid} not found`);
      }
      const unit = JSON.parse(raw.toString('utf8'));
      if (unit.isRecalled) {
        throw new Error(`Cannot transfer recalled unit ${uuid}`);
      }
      if (unit.status === 'SOLD' || unit.status === 'CLAIMED_BY_CONSUMER') {
        throw new Error(`Cannot transfer finalized unit ${uuid}`);
      }
      unit.status = 'IN_TRANSIT';
      unit.pendingReceiverId = toOwnerId;
      unit.pendingReceiverRole = toRole;
      unit.ownershipHistory.push({
        fromOwnerId,
        toOwnerId,
        toRole,
        shipmentNumber,
        action: 'IN_TRANSIT',
        txId,
        timestamp: ts
      });
      await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    }
    return JSON.stringify({ txId, transferred: unitUuids.length, shipmentNumber });
  }

  async receiveShipment(ctx, shipmentNumber, receiverOrgId, unitUuidsJson) {
    const unitUuids = JSON.parse(unitUuidsJson);
    const ts = this._txTimestamp(ctx);
    const txId = ctx.stub.getTxID();

    for (const uuid of unitUuids) {
      const key = `UNIT:${uuid}`;
      const raw = await ctx.stub.getState(key);
      if (!raw || raw.length === 0) throw new Error(`Unit ${uuid} not found`);
      const unit = JSON.parse(raw.toString('utf8'));
      unit.currentOwnerId = receiverOrgId;
      unit.status = `AT_${unit.pendingReceiverRole || 'FACILITY'}`;
      unit.ownershipHistory.push({
        ownerId: receiverOrgId,
        shipmentNumber,
        action: 'SHIPMENT_RECEIVED',
        txId,
        timestamp: ts
      });
      await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    }
    return JSON.stringify({ txId, shipmentNumber, received: unitUuids.length });
  }

  async dispenseUnit(ctx, unitUuid, hospitalId, patientPseudoId) {
    const key = `UNIT:${unitUuid}`;
    const raw = await ctx.stub.getState(key);
    if (!raw || raw.length === 0) throw new Error(`Unit ${unitUuid} not found`);
    const unit = JSON.parse(raw.toString('utf8'));
    if (unit.isRecalled) throw new Error(`Unit ${unitUuid} is recalled`);
    if (unit.status === 'SOLD' || unit.status === 'ADMINISTERED') {
      throw new Error(`Unit ${unitUuid} already consumed`);
    }
    unit.status = 'ADMINISTERED';
    unit.ownershipHistory.push({
      ownerId: hospitalId,
      patientPseudoId,
      action: 'ADMINISTERED',
      txId: ctx.stub.getTxID(),
      timestamp: this._txTimestamp(ctx)
    });
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    return JSON.stringify({ txId: ctx.stub.getTxID(), unitUuid, status: unit.status });
  }

  async markUnitSold(ctx, unitUuid, pharmacyId, prescriptionRef) {
    const key = `UNIT:${unitUuid}`;
    const raw = await ctx.stub.getState(key);
    if (!raw || raw.length === 0) throw new Error(`Unit ${unitUuid} not found`);
    const unit = JSON.parse(raw.toString('utf8'));
    if (unit.isRecalled) throw new Error(`Unit ${unitUuid} is recalled`);
    if (unit.status === 'SOLD' || unit.status === 'CLAIMED_BY_CONSUMER') {
      throw new Error(`Unit ${unitUuid} already SOLD`);
    }
    unit.status = 'SOLD';
    unit.soldByPharmacyId = pharmacyId;
    unit.prescriptionRef = prescriptionRef;
    unit.ownershipHistory.push({
      ownerId: pharmacyId,
      prescriptionRef,
      action: 'SOLD',
      txId: ctx.stub.getTxID(),
      timestamp: this._txTimestamp(ctx)
    });
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    return JSON.stringify({ txId: ctx.stub.getTxID(), unitUuid, status: 'SOLD' });
  }

  async recallBatch(ctx, batchNumber, recallNumber, severity, reason) {
    const key = `BATCH:${batchNumber}`;
    const raw = await ctx.stub.getState(key);
    if (!raw || raw.length === 0) throw new Error(`Batch ${batchNumber} not found`);
    const batch = JSON.parse(raw.toString('utf8'));
    batch.isRecalled = true;
    batch.recallInfo = { recallNumber, severity, reason, txId: ctx.stub.getTxID(), issuedAt: this._txTimestamp(ctx) };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(batch)));
    await ctx.stub.putState(`RECALL:${recallNumber}`, Buffer.from(JSON.stringify(batch.recallInfo)));
    return JSON.stringify(batch.recallInfo);
  }

  async recallUnit(ctx, unitUuidsJson, recallNumber, severity, reason) {
    const unitUuids = JSON.parse(unitUuidsJson);
    const txId = ctx.stub.getTxID();
    const ts = this._txTimestamp(ctx);
    for (const uuid of unitUuids) {
      const key = `UNIT:${uuid}`;
      const raw = await ctx.stub.getState(key);
      if (!raw || raw.length === 0) continue;
      const unit = JSON.parse(raw.toString('utf8'));
      unit.isRecalled = true;
      unit.status = 'RECALLED';
      unit.ownershipHistory.push({ action: 'RECALLED', recallNumber, severity, reason, txId, timestamp: ts });
      await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    }
    return JSON.stringify({ txId, recallNumber, recalledUnits: unitUuids.length });
  }

  async claimByConsumer(ctx, unitUuid, consumerId) {
    const key = `UNIT:${unitUuid}`;
    const raw = await ctx.stub.getState(key);
    if (!raw || raw.length === 0) throw new Error(`Unit ${unitUuid} not found`);
    const unit = JSON.parse(raw.toString('utf8'));
    if (unit.claimedByConsumerId) throw new Error(`Unit ${unitUuid} already claimed`);
    if (unit.isRecalled) throw new Error(`Cannot claim recalled unit ${unitUuid}`);
    unit.claimedByConsumerId = consumerId;
    unit.status = 'CLAIMED_BY_CONSUMER';
    unit.ownershipHistory.push({
      consumerId,
      action: 'CLAIMED_BY_CONSUMER',
      txId: ctx.stub.getTxID(),
      timestamp: this._txTimestamp(ctx)
    });
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    return JSON.stringify({ txId: ctx.stub.getTxID(), unitUuid, claimedByConsumerId: consumerId });
  }

  async registerNFCKey(ctx, unitUuid, publicKeyHex) {
    const key = `UNIT:${unitUuid}`;
    const raw = await ctx.stub.getState(key);
    if (!raw || raw.length === 0) throw new Error(`Unit ${unitUuid} not found`);
    const unit = JSON.parse(raw.toString('utf8'));
    unit.nfcPublicKeyHex = publicKeyHex;
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    return JSON.stringify({ txId: ctx.stub.getTxID(), unitUuid, publicKeyHex });
  }

  async verifyNFCChallenge(ctx, unitUuid, nonceHex, signatureHex) {
    const raw = await ctx.stub.getState(`UNIT:${unitUuid}`);
    if (!raw || raw.length === 0) throw new Error(`Unit ${unitUuid} not found`);
    const unit = JSON.parse(raw.toString('utf8'));
    if (!unit.nfcPublicKeyHex) throw new Error(`No NFC key registered for ${unitUuid}`);
    const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
    const pubDer = Buffer.concat([spkiPrefix, Buffer.from(unit.nfcPublicKeyHex, 'hex')]);
    const pubKey = crypto.createPublicKey({ key: pubDer, format: 'der', type: 'spki' });
    const verified = crypto.verify(null, Buffer.from(nonceHex, 'utf8'), pubKey, Buffer.from(signatureHex, 'hex'));
    return JSON.stringify({ unitUuid, verified, txId: ctx.stub.getTxID() });
  }

  async verifyHashChainPIN(ctx, unitUuid, anchorHashHex) {
    const key = `UNIT:${unitUuid}`;
    const raw = await ctx.stub.getState(key);
    if (!raw || raw.length === 0) throw new Error(`Unit ${unitUuid} not found`);
    const unit = JSON.parse(raw.toString('utf8'));
    if (unit.pinConsumed) throw new Error(`Hash-chain PIN already consumed for ${unitUuid}`);
    if (unit.hashChainAnchorHex !== anchorHashHex) throw new Error(`Hash-chain anchor mismatch`);
    unit.pinConsumed = true;
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(unit)));
    return JSON.stringify({ txId: ctx.stub.getTxID(), unitUuid, pinConsumed: true });
  }

  async recordComplianceProof(ctx, batchNumber, protocol, poseidonCommitment, verifiedStr, publicSignalsJson) {
    const key = `BATCH:${batchNumber}`;
    const raw = await ctx.stub.getState(key);
    if (!raw || raw.length === 0) throw new Error(`Batch ${batchNumber} not found`);
    const batch = JSON.parse(raw.toString('utf8'));
    batch.zkpVerified = verifiedStr === 'true';
    batch.poseidonCommitment = poseidonCommitment;
    batch.complianceProof = {
      protocol,
      poseidonCommitment,
      verified: batch.zkpVerified,
      publicSignals: JSON.parse(publicSignalsJson),
      txId: ctx.stub.getTxID(),
      timestamp: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(batch)));
    return JSON.stringify(batch.complianceProof);
  }

  async updateCUSUM(ctx, shipmentNumber, cusumPos, ewmaTemp, status) {
    const key = `COLDCHAIN:${shipmentNumber}`;
    const state = {
      shipmentNumber,
      cusumPos: Number(cusumPos),
      ewmaTemp: Number(ewmaTemp),
      status,
      txId: ctx.stub.getTxID(),
      updatedAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(state)));
    return JSON.stringify(state);
  }

  async updateEWMA(ctx, shipmentNumber, ewmaTemp, ewmaHumidity) {
    const key = `EWMA:${shipmentNumber}`;
    const state = {
      shipmentNumber,
      ewmaTemp: Number(ewmaTemp),
      ewmaHumidity: Number(ewmaHumidity),
      txId: ctx.stub.getTxID(),
      updatedAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(state)));
    return JSON.stringify(state);
  }

  async updateSLA(ctx, shipmentNumber, distributorId, slaScore, violationsCount) {
    const key = `SLA:${shipmentNumber}`;
    const state = {
      shipmentNumber,
      distributorId,
      slaScore: Number(slaScore),
      violationsCount: Number(violationsCount),
      txId: ctx.stub.getTxID(),
      updatedAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(state)));
    return JSON.stringify(state);
  }

  async updateEscrow(ctx, shipmentNumber, status, releasedAmount, slashedAmount) {
    const key = `ESCROW:${shipmentNumber}`;
    const state = {
      shipmentNumber,
      status,
      releasedAmount: Number(releasedAmount),
      slashedAmount: Number(slashedAmount),
      txId: ctx.stub.getTxID(),
      updatedAt: this._txTimestamp(ctx)
    };
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(state)));
    return JSON.stringify(state);
  }

  async getBatchHistory(ctx, batchNumber) {
    const iterator = await ctx.stub.getHistoryForKey(`BATCH:${batchNumber}`);
    const results = [];
    let res = await iterator.next();
    while (!res.done) {
      results.push({
        txId: res.value.txId,
        isDelete: res.value.isDelete,
        value: res.value.value ? JSON.parse(res.value.value.toString('utf8')) : null
      });
      res = await iterator.next();
    }
    await iterator.close();
    return JSON.stringify(results);
  }

  async getUnitHistory(ctx, unitUuid) {
    const iterator = await ctx.stub.getHistoryForKey(`UNIT:${unitUuid}`);
    const results = [];
    let res = await iterator.next();
    while (!res.done) {
      results.push({
        txId: res.value.txId,
        isDelete: res.value.isDelete,
        value: res.value.value ? JSON.parse(res.value.value.toString('utf8')) : null
      });
      res = await iterator.next();
    }
    await iterator.close();
    return JSON.stringify(results);
  }
}

module.exports = DrugContract;
