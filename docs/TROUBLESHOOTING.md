# MEDVERIFY — Troubleshooting Guide

1. **Backend reports `Fabric credentials missing`**:
   - Either start the Hyperledger Fabric 2.5 test-network via `fabric-network/scripts/deploy-chaincode.sh` with `FABRIC_MODE=gateway`, or set `FABRIC_MODE=local-dev-ledger` in `.env` for local academic demonstration.
2. **Backend reports `ZKP circuit artifacts missing`**:
   - Run `npm --prefix zkp run compile && npm --prefix zkp run setup` to generate `zkp/build/batchCompliance_js/batchCompliance.wasm` and `zkp/keys/batchCompliance_plonk.zkey`.
3. **AI service returns 503 (`PatchCore ONNX model not loaded`)**:
   - Run `python scripts/generate_reference_dataset.py` and `python -m scripts.build_patchcore_onnx` inside `ai-service/`.
4. **MongoDB connection refused (`ECONNREFUSED 127.0.0.1:27017`)**:
   - Start MongoDB (`docker compose up -d mongodb` or local `mongod` service) before starting `backend` or running `npm run seed`.
5. **Hospital inventory did not decrement on prescription**:
   - Expected behavior by design! Hospital inventory decrements **only** upon executing Medication Administration (`/hospital/administration`), never upon prescription creation.
