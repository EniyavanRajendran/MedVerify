# MEDVERIFY — System Architecture

## 1. High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Presentation Layer (SvelteKit + Tailwind + Leaflet + Chart.js)"]
        Mfg["Manufacturer Portal"]
        Dist["Distributor Portal"]
        Pharm["Pharmacy Portal"]
        Hosp["Hospital Portal"]
        Gov["Government Authority Portal"]
        Cons["Consumer & Public Verify"]
    end

    subgraph API["Backend API Gateway (Express.js /api/v1 + Socket.IO)"]
        Auth["Auth / JWT / TOTP MFA / X.509 / RBAC"]
        Supply["Supply Chain & EPCIS 2.0"]
        Clinical["EHR HKDF + AES-256-GCM + FHIR R4 + Merkle"]
        Crypto["Ed25519 NFC + Hash-Chain PIN + ZKP Verifier"]
        Analytics["CUSUM/EWMA + SLA Escrow + ST-DBSCAN"]
        Alerts["Socket.IO + Nodemailer + WebPush + Twilio/Telegram"]
    end

    subgraph Data["Persistence & Microservices"]
        Mongo[("MongoDB 7.x\n29 Collections + 2dsphere")]
        Fabric["Hyperledger Fabric 2.5\ndrugContract & patientRecordContract"]
        ZKP["Circom + snarkjs\nPoseidon + Plonk"]
        AI["Python FastAPI\nPatchCore / ONNX Runtime / OpenCV"]
    end

    Clients -->|HTTPS REST & WSS| API
    API --> Mongo
    API -->|Fabric Gateway gRPC| Fabric
    Crypto --> ZKP
    API -->|HTTP Multipart| AI
```

## 2. Cryptographic & Trust Boundaries

1. **Supply-Chain Authenticity**: Every physical pack receives a unique UUID minted on Hyperledger Fabric (`registerUnit`), optionally bound to an Ed25519 NFC device public key (`registerNFCKey`) and an $N$-step SHA-256 hash-chain scratch PIN (`H^N(seed)`).
2. **Privacy-Preserving Compliance (ZKP)**: Manufacturers prove batch potency, manufacturing licence validity, and temperature compliance against a Poseidon commitment in Circom without revealing proprietary cost, yield, or supplier metadata.
3. **EHR Confidentiality & Integrity**: Hospital records never touch the blockchain in plaintext. Patient records use pseudonymous IDs, per-patient keys derived via `HKDF-SHA256(masterKey, patientSalt, info)`, `AES-256-GCM` (random 12-byte IV + 16-byte auth tag), SHA-256 record digests, append-only version chains, and periodic Merkle roots anchored to `patientRecordContract`.
4. **Hospital Tenant & Consent Isolation**: Queries are scoped strictly to `hospitalId`. Cross-hospital or Government regulatory inspection requires explicit patient consent or a documented lawful-authority purpose recorded in both MongoDB `auditLogs` and Fabric `recordPurposeBasedAccess()`.

## 3. Portals & Route Separation

Each of the six roles has an isolated route group under `frontend/src/routes/`:
- `/manufacturer/*`
- `/distributor/*`
- `/pharmacy/*`
- `/hospital/*`
- `/government/*`
- `/consumer/*` (plus unauthenticated `/verify`)
