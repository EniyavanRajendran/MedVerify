# MEDVERIFY Fabric Network Setup Guide

1. On **Ubuntu 20.04/22.04** or **Windows 11 WSL2**:
   ```bash
   curl -sSLO https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh
   chmod +x install-fabric.sh
   ./install-fabric.sh docker samples binary
   ```
2. Deploy MEDVERIFY chaincode (`drugContract` & `patientRecordContract`) onto `medverify-channel`:
   ```bash
   bash fabric-network/scripts/deploy-chaincode.sh
   ```
3. Copy/symlink `fabric-samples/test-network/organizations` into `MEDVERIFY/fabric-network/organizations` and set `FABRIC_MODE=gateway` in `.env`.
4. For isolated academic CI/development without running Docker Fabric peers, explicitly set `FABRIC_MODE=local-dev-ledger` in `.env` (maintains an append-only SHA-256 hash-chained local ledger at `backend/logs/dev-fabric-ledger.jsonl`). Never use `local-dev-ledger` in production.
