# MEDVERIFY — Project Plan

**Institution**: Nandha Engineering College, Erode — Department of Computer Science and Engineering (Cyber Security)  
**Team**: Eniyavan R (23CC013), Deepakkumar E (23CC009), Priyadharshini K (23CC042)  
**Supervisor**: Mr. R. Klothungasuryapandi, M.E.

## 1. Objectives

1. Eliminate counterfeit pharmaceuticals via immutable **Hyperledger Fabric 2.5** unit tokenization (unique UUID per unit) paired with multi-factor physical authentication (**QR**, **Ed25519 NFC challenge-response**, **one-time hash-chain scratch PIN**, and **PatchCore ONNX visual inspection**).
2. Protect manufacturer intellectual property during regulatory compliance checks using **Circom + Poseidon + snarkjs Zero-Knowledge Proofs (Plonk)**.
3. Guarantee cold-chain integrity across logistics using **CUSUM** and **EWMA** statistical drift detection coupled with smart-contract **SLA escrow and reputation scoring**.
4. Detect counterfeit and epidemiological hotspots using **ST-DBSCAN** spatio-temporal clustering on MongoDB GeoJSON `2dsphere` telemetry and issue **geo-fenced advisories**.
5. Safeguard Hospital Electronic Health Records (EHRs) with **pseudonymous patient IDs**, **per-patient HKDF**, **AES-256-GCM**, **SHA-256 append-only versioning**, **Merkle root Fabric anchoring**, **strict hospital tenant isolation**, **consent enforcement**, **HL7 FHIR R4**, and **purpose-based Government audit logging**.
6. Ensure regulatory governance where only Government-approved organisations receive X.509 certificates and operational portal access, while consumers verify products publicly without login.

## 2. Phase Roadmap (15 Phases)

| Phase | Scope | Key Deliverables |
|---|---|---|
| 1 | Architecture & Design System | Folder layout, SvelteKit shell, Tailwind enterprise palette, reusable UI primitives, Express core |
| 2 | Identity & Governance Gate | JWT + refresh rotation, bcrypt/Argon2, TOTP MFA, RBAC, X.509 CA, org registration & Gov approvals |
| 3 | Manufacturer Portal | Catalogue, `createBatch()`, `registerUnit()`, UUIDs, QR, NFC Ed25519 keys, hash-chain PINs, shipments |
| 4 | Distributor Portal | Shipment verification vs Fabric, receipt, inventory, pharmacy/hospital transfers, cold-chain views |
| 5 | Pharmacy Portal | Incoming stock, QR scanner, 10-step dispensing gate, FHIR Rx validation, `SOLD` lock, recalls/expiry |
| 6 | Hospital & Encrypted EHR | Patients, HKDF+AES-256-GCM, Merkle anchoring, tenant isolation, consent, Administration Inventory Rule |
| 7 | Government Portal | Approvals, org directory, certs, recalls + patient impact tracking, purpose-based EHR audit, explorer |
| 8 | Consumer Portal | Public QR verify, NFC simulator, hash-chain PIN consumption, `claimByConsumer()`, suspicious reporting |
| 9 | Zero-Knowledge Proofs | `batchCompliance.circom`, Poseidon, Plonk setup/prover/verifier, Fabric `recordComplianceProof()` |
| 10 | PatchCore AI Vision | 15–20 reference packaging images, ONNX feature/coreset model, heatmap generation, warning UX |
| 11 | Cold-Chain SPC & Escrow | Sensor simulator, CUSUM/EWMA calculators, brief-spike filtering, SLA violations, escrow release/slash |
| 12 | ST-DBSCAN & Geo-Fencing | Haversine clustering, `2dsphere` queries, Leaflet hotspot visualization, geo-fenced advisories |
| 13 | Interop, Alerts & Analytics | GS1 EPCIS 2.0, HL7 FHIR R4, Socket.IO + Email/Push/Twilio/Telegram, CSV/PDF analytics per role |
| 14 | Seed Data & Full Testing | Fictional demo seed, unit/API/crypto/ZKP/AI/chaincode/E2E tests, live browser QA |
| 15 | Docker & Documentation | Dockerfiles, `docker-compose.yml`, Fabric scripts, 13 docs, final acceptance audit |
