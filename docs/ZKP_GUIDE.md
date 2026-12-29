# MEDVERIFY — Zero-Knowledge Proof Guide (Circom + Poseidon + Plonk)

## Circuit Design (`zkp/circuits/batchCompliance.circom`)

- **Private Inputs**: `batchSecretSalt`, `potencyScaled`, `storageTempScaled`, `unitCostPrivate`, `licenceValidFlag`.
- **Public Inputs**: `expectedCommitment`, `minPotencyScaled`, `minTempScaled`, `maxTempScaled`, `manufactureTs`, `expiryTs`.
- **Invariants Enforced**:
  1. `Poseidon(5)(privateInputs) === expectedCommitment`
  2. `licenceValidFlag === 1`
  3. `potencyScaled >= minPotencyScaled`
  4. `minTempScaled <= storageTempScaled <= maxTempScaled` (shifted by `+10000` for negative temperatures)
  5. `expiryTs > manufactureTs`

## Build & Setup Commands

```bash
cd zkp
npm install
npm run compile   # Compiles batchCompliance.circom -> .r1cs, .sym, .wasm
npm run setup     # Runs Powers of Tau (2^12) + Plonk setup -> .zkey + vkey.json
npm test          # Runs real proof generation & constraint rejection tests
```
