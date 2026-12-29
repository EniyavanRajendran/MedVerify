# MEDVERIFY — Cybersecurity & Cryptographic Architecture Guide

1. **Identity & Access Control**:
   - Passwords hashed with `bcryptjs` (cost 12); JWT access tokens (15m) + rotated refresh tokens (7d, SHA-256 hashed at rest).
   - TOTP RFC 6238 MFA secrets encrypted with AES-256-GCM before persistence.
   - Government approval gate: unapproved Manufacturer/Distributor/Pharmacy/Hospital accounts receive `403 ORGANISATION_NOT_APPROVED` on operational routes.
   - X.509 v3 certificates signed by the Regulatory Root CA (`node-forge`) issued on approval and revocable by Government.
2. **Physical Anti-Counterfeiting**:
   - **QR**: UUID + SHA-256 payload digest + HMAC signature.
   - **Ed25519 NFC**: Challenge-response nonce (`nfcChallenges` single-use) verified against registered Ed25519 public key. Software simulator signs only demo tags.
   - **Hash-Chain Scratch PIN**: `H^N(seed)` anchor stored; submitting pre-image verifies `SHA256(pin) == anchor` and permanently consumes the PIN.
3. **EHR Confidentiality & Governance**:
   - Pseudonymous patient IDs + 16-byte random salt + `HKDF-SHA256` per-patient key derivation + `AES-256-GCM` with random 12-byte IV, AAD binding, and 16-byte auth tag.
   - Strict `hospitalId` tenant isolation; Government EHR inspection requires documented purpose + active consent or statutory recall basis and writes to both `auditLogs` and Fabric.
4. **API Hardening**: Helmet headers, strict CORS, rate limiting, Zod validation, Multer MIME/size filtering, and SHA-256 hash-chained `auditLogs`.
