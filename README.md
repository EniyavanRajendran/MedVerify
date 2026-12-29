# MEDVERIFY

**A Blockchain-Based Pharmaceutical Traceability and Secure Healthcare Management System**

> **Institution**: Nandha Engineering College, Erode — Department of Computer Science and Engineering (Cyber Security)  
> **Team**: Eniyavan R (`23CC013`), Deepakkumar E (`23CC009`), Priyadharshini K (`23CC042`)  
> **Supervisor**: Mr. R. Klothungasuryapandi, M.E.

---

## Overview

MEDVERIFY is an enterprise-grade full-stack pharmaceutical supply-chain traceability, anti-counterfeiting, regulatory compliance, and privacy-preserving Electronic Health Record (EHR) platform. It unifies six independent operational portals under one cryptographic and blockchain-backed trust fabric:

1. **Manufacturer** — Medicine catalogue, batch creation (`createBatch`), individual unit UUID tokenization (`registerUnit`), QR code generation, Ed25519 NFC key provisioning, hash-chain scratch PIN generation, Zero-Knowledge Proof (ZKP) compliance proofs, and outbound shipments.
2. **Distributor** — Blockchain-verified shipment receipt, inventory management, cold-chain telemetry, CUSUM & EWMA statistical drift monitoring, SLA/escrow tracking, and verified transfers to approved pharmacies and hospitals.
3. **Pharmacy** — 10-step pre-dispensing verification pipeline (UUID, blockchain authenticity, expiry, recall, duplicate, sold status, HL7 FHIR prescription validation, dispense logging, permanent `SOLD` state transition, reuse prevention).
4. **Hospital** — Complete EHR & clinical workflow with pseudonymous patient IDs, per-patient HKDF key derivation, AES-256-GCM encryption (random 12-byte IV + auth tag), SHA-256 append-only versioning, Merkle tree anchoring on Hyperledger Fabric, strict tenant isolation, consent management, and the **Administration Inventory Rule** (inventory decreases only on medication administration, never on prescription creation).
5. **Government Authority** — Organisation registration review & X.509 certificate issuance, batch/recall management with recall-to-patient impact tracking, purpose-based audited patient record inspection, CUSUM/EWMA & SLA oversight, ST-DBSCAN counterfeit/outbreak hotspot mapping, and geo-fenced advisories.
6. **Consumer** — Unauthenticated public QR verification (`Genuine`, `Invalid`, `Duplicate`, `Expired`, `Recalled`, `Already Sold`, `Authentication Failed`), Ed25519 NFC challenge-response (with software simulator), one-time hash-chain PIN verification, `claimByConsumer()` ownership claim, AI packaging anomaly inspection, and suspicious pack reporting.

---

## Project Structure

```text
MEDVERIFY/
├── frontend/          # SvelteKit + Tailwind CSS + Chart.js + Leaflet + Socket.IO
├── backend/           # Node.js Express /api/v1 REST API + Socket.IO + Mongoose
├── chaincode/         # Hyperledger Fabric 2.5 JS Chaincode (drugContract, patientRecordContract)
├── zkp/               # Circom + Poseidon + snarkjs Zero-Knowledge Proof circuits & prover
├── ai-service/        # Python FastAPI + OpenCV + ONNX Runtime / PatchCore anomaly service
├── fabric-network/    # Hyperledger Fabric 2.5 test-network configuration & deployment scripts
├── docs/              # Full architecture, workflow, schema, API, security & deployment docs
├── docker/            # Dockerfiles & service configs (MongoDB, Nginx, etc.)
├── scripts/           # Seed scripts, setup automation & dev runners
├── tests/             # End-to-end integration & security verification suites
├── docker-compose.yml
└── .env.example
```

---

## Quick Start (Local Development)

> See [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) for full Windows (WSL2 + Docker Desktop), Ubuntu, and Hyperledger Fabric setup instructions.

1. Copy `.env.example` to `.env` and configure secrets.
2. Start infrastructure (`docker compose up -d mongodb ai-service`) or run services individually.
3. Install dependencies:
   - `cd backend && npm install`
   - `cd frontend && npm install`
   - `cd ai-service && pip install -r requirements.txt`
   - `cd zkp && npm install`
4. Seed fictional demonstration data:
   - `cd backend && npm run seed`
5. Start backend (`npm run dev` on port `5000`), AI service (`uvicorn app.main:app --port 8000`), and frontend (`npm run dev` on port `5173`).

---

## Disclaimer

All organisations, batches, patients, clinical records, and geographic locations in the seed dataset are **strictly fictional** for academic demonstration and cybersecurity testing. AI packaging anomaly detection provides probabilistic inspection alerts and does **not** constitute definitive proof of counterfeiting.
