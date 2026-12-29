import { describe, it, expect } from 'vitest';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { buildPoseidon } from 'circomlibjs';
import * as snarkjs from 'snarkjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const zkpRoot = path.resolve(__dirname, '..');

describe('Circom Poseidon + Plonk Zero-Knowledge Proof', () => {
  it('generates and verifies a real Plonk proof for compliant batch inputs', async () => {
    const wasmPath = path.join(zkpRoot, 'build', 'batchCompliance_js', 'batchCompliance.wasm');
    const zkeyPath = path.join(zkpRoot, 'keys', 'batchCompliance_plonk.zkey');
    const vkeyPath = path.join(zkpRoot, 'keys', 'batchCompliance_plonk_vkey.json');

    expect(fs.existsSync(wasmPath)).toBe(true);
    expect(fs.existsSync(zkeyPath)).toBe(true);
    expect(fs.existsSync(vkeyPath)).toBe(true);

    const poseidon = await buildPoseidon();
    const commitment = poseidon.F.toString(poseidon([12345n, 992n, 50n, 1450n, 1n]));

    const input = {
      batchSecretSalt: '12345',
      potencyScaled: '992',
      storageTempScaled: '50',
      unitCostPrivate: '1450',
      licenceValidFlag: '1',
      expectedCommitment: commitment,
      minPotencyScaled: '950',
      minTempScaled: '20',
      maxTempScaled: '80',
      manufactureTs: '1700000000',
      expiryTs: '1800000000'
    };

    const { proof, publicSignals } = await snarkjs.plonk.fullProve(input, wasmPath, zkeyPath);
    const vKey = JSON.parse(fs.readFileSync(vkeyPath, 'utf8'));
    const ok = await snarkjs.plonk.verify(vKey, publicSignals, proof);
    expect(ok).toBe(true);
  }, 30000);

  it('rejects non-compliant private potency below threshold', async () => {
    const wasmPath = path.join(zkpRoot, 'build', 'batchCompliance_js', 'batchCompliance.wasm');
    const zkeyPath = path.join(zkpRoot, 'keys', 'batchCompliance_plonk.zkey');
    const poseidon = await buildPoseidon();
    const commitment = poseidon.F.toString(poseidon([12345n, 850n, 50n, 1450n, 1n]));

    await expect(
      snarkjs.plonk.fullProve(
        {
          batchSecretSalt: '12345',
          potencyScaled: '850',
          storageTempScaled: '50',
          unitCostPrivate: '1450',
          licenceValidFlag: '1',
          expectedCommitment: commitment,
          minPotencyScaled: '950',
          minTempScaled: '20',
          maxTempScaled: '80',
          manufactureTs: '1700000000',
          expiryTs: '1800000000'
        },
        wasmPath,
        zkeyPath
      )
    ).rejects.toThrow();
  });
});
