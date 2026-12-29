import fs from 'fs';
import path from 'path';
import { buildPoseidon } from 'circomlibjs';
import * as snarkjs from 'snarkjs';
import { env } from '../config/env.js';

let poseidonInstance = null;

async function getPoseidon() {
  if (!poseidonInstance) {
    poseidonInstance = await buildPoseidon();
  }
  return poseidonInstance;
}

/**
 * Computes a real Poseidon hash over field elements using circomlibjs.
 */
export async function computePoseidonHash(inputs) {
  const poseidon = await getPoseidon();
  const bigInts = inputs.map((v) => BigInt(v));
  const hash = poseidon(bigInts);
  return poseidon.F.toString(hash);
}

/**
 * Generates a real Zero-Knowledge Proof (Plonk or Groth16 via snarkjs)
 * proving batch compliance (potency >= minPotency, temp within bounds, licence active, expiry > manufacture)
 * against a public Poseidon commitment without revealing private production/cost inputs.
 */
export async function generateBatchComplianceProof({
  batchSecretSalt,
  potencyScaled,
  storageTempScaled,
  unitCostPrivate,
  licenceValidFlag,
  minPotencyScaled = 950,
  minTempScaled = 20,
  maxTempScaled = 250,
  manufactureTs,
  expiryTs
}) {
  const poseidonCommitment = await computePoseidonHash([
    batchSecretSalt,
    potencyScaled,
    storageTempScaled,
    unitCostPrivate,
    licenceValidFlag
  ]);

  const protocol = env.zkpProtocol === 'groth16' ? 'groth16' : 'plonk';
  const wasmPath = path.join(env.zkpArtifactsDir, 'batchCompliance_js', 'batchCompliance.wasm');
  const zkeyPath = path.join(env.zkpKeysDir, `batchCompliance_${protocol}.zkey`);
  const vkeyPath = path.join(env.zkpKeysDir, `batchCompliance_${protocol}_vkey.json`);

  if (!fs.existsSync(wasmPath) || !fs.existsSync(zkeyPath) || !fs.existsSync(vkeyPath)) {
    throw new Error(
      `ZKP circuit artifacts missing (${wasmPath} or ${zkeyPath}). Run "npm --prefix zkp run compile && npm --prefix zkp run setup".`
    );
  }

  const input = {
    batchSecretSalt: String(batchSecretSalt),
    potencyScaled: String(potencyScaled),
    storageTempScaled: String(storageTempScaled),
    unitCostPrivate: String(unitCostPrivate),
    licenceValidFlag: String(licenceValidFlag),
    expectedCommitment: String(poseidonCommitment),
    minPotencyScaled: String(minPotencyScaled),
    minTempScaled: String(minTempScaled),
    maxTempScaled: String(maxTempScaled),
    manufactureTs: String(manufactureTs),
    expiryTs: String(expiryTs)
  };

  const prover = protocol === 'groth16' ? snarkjs.groth16 : snarkjs.plonk;
  const { proof, publicSignals } = await prover.fullProve(input, wasmPath, zkeyPath);
  const vKey = JSON.parse(fs.readFileSync(vkeyPath, 'utf8'));
  const verified = await prover.verify(vKey, publicSignals, proof);

  return {
    protocol,
    poseidonCommitment,
    publicSignals,
    proof,
    verified
  };
}

export async function verifyBatchComplianceProof({ protocol = env.zkpProtocol, proof, publicSignals }) {
  const proto = protocol === 'groth16' ? 'groth16' : 'plonk';
  const vkeyPath = path.join(env.zkpKeysDir, `batchCompliance_${proto}_vkey.json`);
  if (!fs.existsSync(vkeyPath)) {
    throw new Error(`Verification key missing at ${vkeyPath}`);
  }
  const vKey = JSON.parse(fs.readFileSync(vkeyPath, 'utf8'));
  const verifier = proto === 'groth16' ? snarkjs.groth16 : snarkjs.plonk;
  return verifier.verify(vKey, publicSignals, proof);
}
