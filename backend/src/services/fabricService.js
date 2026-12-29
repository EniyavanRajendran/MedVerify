import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import * as grpc from '@grpc/grpc-js';
import { connect, signers } from '@hyperledger/fabric-gateway';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

/**
 * Hyperledger Fabric 2.5 Gateway Service.
 *
 * Strictly enforces real Fabric Gateway connectivity when FABRIC_MODE=gateway.
 * Never silently falls back to MongoDB when a Fabric transaction fails.
 * An explicit `FABRIC_MODE=local-dev-ledger` mode is provided solely for isolated
 * development/CI environments where Docker Fabric peers are not started,
 * maintaining an append-only SHA-256 hash-chained local ledger file for deterministic verification.
 */
class FabricService {
  constructor() {
    this.client = null;
    this.gateway = null;
    this.devLedgerPath = path.resolve(process.cwd(), 'logs/dev-fabric-ledger.jsonl');
  }

  async _getGateway() {
    if (this.gateway) return this.gateway;

    if (!fs.existsSync(env.fabricTlsCertPath) || !fs.existsSync(env.fabricCertPath)) {
      throw new Error(
        `Fabric credentials missing. Expected TLS cert at "${env.fabricTlsCertPath}" and identity cert at "${env.fabricCertPath}". Start fabric-network or configure FABRIC_MODE.`
      );
    }

    const tlsRootCert = fs.readFileSync(env.fabricTlsCertPath);
    const tlsCredentials = grpc.credentials.createSsl(tlsRootCert);
    this.client = new grpc.Client(env.fabricPeerEndpoint, tlsCredentials, {
      'grpc.ssl_target_name_override': env.fabricPeerHostAlias
    });

    const certPem = fs.readFileSync(env.fabricCertPath);
    const keyFiles = fs.readdirSync(env.fabricKeyDir);
    if (!keyFiles.length) {
      throw new Error(`No private key found in FABRIC_KEY_DIR: ${env.fabricKeyDir}`);
    }
    const keyPem = fs.readFileSync(path.join(env.fabricKeyDir, keyFiles[0]));
    const privateKey = crypto.createPrivateKey(keyPem);

    this.gateway = connect({
      client: this.client,
      identity: { mspId: env.fabricMspId, credentials: certPem },
      signer: signers.newPrivateKeySigner(privateKey),
      evaluateOptions: () => ({ deadline: Date.now() + 5000 }),
      endorseOptions: () => ({ deadline: Date.now() + 15000 }),
      submitOptions: () => ({ deadline: Date.now() + 5000 }),
      commitStatusOptions: () => ({ deadline: Date.now() + 60000 })
    });

    return this.gateway;
  }

  _appendDevLedgerEntry({ contractName, fnName, args, callerIdentity }) {
    const dir = path.dirname(this.devLedgerPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    let prevHash = '0'.repeat(64);
    let blockNumber = 1;
    if (fs.existsSync(this.devLedgerPath)) {
      const lines = fs.readFileSync(this.devLedgerPath, 'utf8').trim().split('\n').filter(Boolean);
      if (lines.length) {
        const last = JSON.parse(lines[lines.length - 1]);
        prevHash = last.blockHash;
        blockNumber = last.blockNumber + 1;
      }
    }

    const txId = `fabtx-${crypto.randomBytes(16).toString('hex')}`;
    const timestamp = new Date().toISOString();
    const blockHash = crypto
      .createHash('sha256')
      .update(JSON.stringify({ prevHash, blockNumber, txId, contractName, fnName, args, callerIdentity, timestamp }))
      .digest('hex');

    const entry = {
      mode: 'local-dev-ledger',
      channel: env.fabricChannelName,
      contractName,
      fnName,
      args,
      callerIdentity,
      txId,
      blockNumber,
      prevHash,
      blockHash,
      timestamp
    };

    fs.appendFileSync(this.devLedgerPath, JSON.stringify(entry) + '\n', 'utf8');
    return entry;
  }

  readDevLedger(limit = 100) {
    if (!fs.existsSync(this.devLedgerPath)) return [];
    const lines = fs.readFileSync(this.devLedgerPath, 'utf8').trim().split('\n').filter(Boolean);
    return lines.slice(-limit).reverse().map((l) => JSON.parse(l));
  }

  async submitTransaction(contractName, fnName, args = [], callerIdentity = {}) {
    const mode = process.env.FABRIC_MODE || env.fabricMode;
    if (mode === 'disabled') {
      throw new Error('Hyperledger Fabric is disabled (FABRIC_MODE=disabled)');
    }

    if (mode === 'local-dev-ledger') {
      const entry = this._appendDevLedgerEntry({ contractName, fnName, args, callerIdentity });
      return {
        txId: entry.txId,
        blockNumber: entry.blockNumber,
        payload: { ok: true, txId: entry.txId, mode: 'local-dev-ledger' }
      };
    }

    const gateway = await this._getGateway();
    const network = gateway.getNetwork(env.fabricChannelName);
    const contract = network.getContract(contractName);
    const stringArgs = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a)));
    const resultBytes = await contract.submitTransaction(fnName, ...stringArgs);
    const resultText = Buffer.from(resultBytes).toString('utf8');
    let parsed = resultText;
    try {
      parsed = JSON.parse(resultText);
    } catch {
      // plain string response
    }
    const txId = parsed?.txId || `fabric-${crypto.randomBytes(12).toString('hex')}`;
    logger.info('Fabric transaction committed', { contractName, fnName, txId });
    return { txId, blockNumber: parsed?.blockNumber || null, payload: parsed };
  }

  async evaluateTransaction(contractName, fnName, args = []) {
    const mode = process.env.FABRIC_MODE || env.fabricMode;
    if (mode === 'disabled') {
      throw new Error('Hyperledger Fabric is disabled (FABRIC_MODE=disabled)');
    }

    if (mode === 'local-dev-ledger') {
      const entries = this.readDevLedger(500);
      return { mode: 'local-dev-ledger', matchedEntries: entries.filter((e) => e.contractName === contractName) };
    }

    const gateway = await this._getGateway();
    const network = gateway.getNetwork(env.fabricChannelName);
    const contract = network.getContract(contractName);
    const stringArgs = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a)));
    const resultBytes = await contract.evaluateTransaction(fnName, ...stringArgs);
    const text = Buffer.from(resultBytes).toString('utf8');
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
}

export const fabricService = new FabricService();
