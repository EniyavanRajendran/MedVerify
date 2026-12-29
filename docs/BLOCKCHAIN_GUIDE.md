# MEDVERIFY — Hyperledger Fabric 2.5 Blockchain Guide

## Chaincode Contracts (`chaincode/`)

1. **`DrugContract`** (`chaincode/lib/drugContract.js`):
   - `createBatch`, `registerUnit`, `verifyUnit`, `transferUnit`, `receiveShipment`, `dispenseUnit`, `markUnitSold`, `recallBatch`, `recallUnit`, `claimByConsumer`, `registerNFCKey`, `verifyNFCChallenge`, `verifyHashChainPIN`, `recordComplianceProof`, `updateCUSUM`, `updateEWMA`, `updateSLA`, `updateEscrow`, `getBatchHistory`, `getUnitHistory`.
2. **`PatientRecordContract`** (`chaincode/lib/patientRecordContract.js`):
   - `anchorMerkleRoot`, `verifyMerkleRoot`, `recordEHRVersion`, `getEHRHash`, `grantConsentReference`, `revokeConsentReference`, `recordPurposeBasedAccess`, `getPatientAuditHistory`.
   - Never stores plaintext patient records on-chain — only pseudonymous identifiers, SHA-256 digests, Merkle roots, consent references, and audit logs.

## Gateway Integration (`backend/src/services/fabricService.js`)

- Uses `@hyperledger/fabric-gateway` + `@grpc/grpc-js` when `FABRIC_MODE=gateway`.
- Never silently substitutes MongoDB writes for failed Fabric transactions.
- When Fabric peers are offline in isolated academic/CI environments, explicitly set `FABRIC_MODE=local-dev-ledger` to record hash-chained ledger entries to `backend/logs/dev-fabric-ledger.jsonl`.
