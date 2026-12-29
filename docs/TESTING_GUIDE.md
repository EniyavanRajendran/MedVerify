# MEDVERIFY — Testing Guide

## Test Suites

| Layer | Command | Coverage |
|---|---|---|
| Backend Crypto & Algorithms | `npm --prefix backend test` | HKDF + AES-256-GCM, Merkle proofs, Ed25519 NFC, Hash-Chain PIN, CUSUM/EWMA, Escrow, ST-DBSCAN |
| Backend API Integration | `npm --prefix backend test` | Full 6-role lifecycle, Gov approval gate, 10-step pharmacy dispense reuse lock, Hospital Administration Inventory Rule, EHR audit governance |
| Hyperledger Fabric Chaincode | `npm --prefix chaincode test` | `DrugContract` & `PatientRecordContract` unit/lifecycle verification |
| Circom ZKP Pipeline | `npm --prefix zkp test` | Poseidon + Plonk proof generation, verification, and invalid potency constraint rejection |
| AI Vision Service | `cd ai-service && python -m pytest -v` | FastAPI `/health`, PatchCore ONNX inference on genuine vs tampered seal & label defect samples |
| Frontend Build & Checks | `npm --prefix frontend run check && npm --prefix frontend test` | SvelteKit type diagnostics, route generation, and role navigation tests |
