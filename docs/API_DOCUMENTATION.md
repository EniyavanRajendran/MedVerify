# MEDVERIFY — REST API v1 Documentation (`/api/v1`)

## Authentication (`/api/v1/auth`)
- `POST /register/consumer` — Self-register Consumer account.
- `POST /register/organisation` — Multipart registration with licence upload (`PENDING` until Government approval).
- `POST /login` — Email/password + optional TOTP MFA (`expectedRole` supported).
- `POST /refresh` — Refresh-token rotation.
- `POST /logout` — Revoke active refresh token.
- `POST /mfa/setup` & `POST /mfa/verify` — TOTP QR provisioning and activation.
- `GET /me` — Current user, organisation, X.509 certificate, and registration status.

## Manufacturer (`/api/v1/manufacturer`) — Approved `MANUFACTURER` only
- `GET /dashboard`, `POST /licences`, `GET /certificates`, `GET /blockchain-history`
- `GET /medicines`, `POST /medicines`
- `GET /batches`, `POST /batches` (`createBatch()`)
- `GET /units`, `POST /units` (`registerUnit()` -> UUID + QR + Ed25519 NFC + Hash-Chain PIN)
- `GET /distributors`, `GET /shipments`, `POST /shipments`

## Distributor (`/api/v1/distributor`) — Approved `DISTRIBUTOR` only
- `GET /dashboard`, `GET /shipments/incoming`
- `POST /shipments/:id/verify` — Verify shipment against Fabric ledger
- `POST /shipments/:id/receive` — Confirm receipt & settle SLA escrow
- `GET /inventory`, `GET /receivers`, `GET /transfers`, `POST /transfers`, `GET /compliance`

## Pharmacy (`/api/v1/pharmacy`) — Approved `PHARMACY` only
- `GET /dashboard`, `GET /shipments/incoming`, `POST /shipments/:id/receive`, `GET /inventory`
- `POST /dispense/verify` — 7-point pre-dispense eligibility check
- `POST /dispense` — 10-step dispense + permanent `SOLD` lock + reuse prevention
- `GET /sales`, `GET /alerts`

## Hospital (`/api/v1/hospital`) — Approved `HOSPITAL` + Tenant Isolation
- `GET /dashboard`, `GET /patients`, `POST /patients`, `GET /patients/:id`, `POST /patients/:id/admission`
- `POST /ehr` — Append-only encrypted EHR record (`CONSULTATION`, `DIAGNOSIS`, `LAB_REPORT`)
- `GET /prescriptions`, `POST /prescriptions` (no inventory reduction), `POST /prescriptions/:id/prepare`, `POST /prescriptions/:id/administer` (decrements inventory), `POST /prescriptions/:id/cancel`
- `POST /merkle/anchor`, `GET /merkle/verify/:recordId`, `POST /consents`, `POST /consents/:id/revoke`
- `GET /operations`, `POST /shipments/:id/receive`

## Government (`/api/v1/government`) — `GOVERNMENT` only
- `GET /dashboard`, `GET /registrations`, `POST /registrations/:id/approve`, `POST /registrations/:id/reject`
- `GET /organisations`, `GET /certificates`, `POST /certificates/:id/revoke`
- `GET /batches`, `GET /recalls`, `POST /recalls`, `GET /recalls/:id/impact`
- `POST /ehr-audit/inspect` — Purpose-based EHR audit (requires consent or statutory recall authority)
- `GET /compliance-explorer`

## Public & Consumer (`/api/v1/public/*`, `/api/v1/consumer/*`)
- `POST /public/verify` — Unauthenticated QR verification (`GENUINE`, `INVALID`, `DUPLICATE`, `EXPIRED`, `RECALLED`, `ALREADY_SOLD`)
- `POST /public/nfc/challenge`, `POST /public/nfc/simulate-sign`, `POST /public/nfc/verify`
- `POST /public/pin/verify`, `POST /public/ai-scan`, `POST /public/report-suspicious`
- `POST /consumer/claim`, `GET /consumer/history`

## ZKP, Telemetry, Analytics & Interop
- `GET /zkp`, `POST /zkp/generate`, `POST /zkp/verify`
- `POST /telemetry/cold-chain/reading`, `POST /telemetry/cold-chain/simulate`, `POST /telemetry/st-dbscan/run`, `POST /telemetry/advisories`
- `GET /analytics/:role`, `GET /analytics/export/csv`, `GET /analytics/export/pdf`
- `GET /interop/epcis/shipments/:shipmentNumber`, `GET /interop/fhir/*`
