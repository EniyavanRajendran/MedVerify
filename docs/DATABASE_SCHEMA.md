# MEDVERIFY — MongoDB Database Schema Reference (29 Collections)

Database engine: **MongoDB 6.x / 7.x** via Mongoose ODM.

| # | Collection | Key Indexes & Security Design |
|---|---|---|
| 1 | `users` | Unique `email`, `{ role, approvalStatus }`, bcrypt hash (`select: false`), encrypted TOTP secret, rotated refresh tokens |
| 2 | `certificates` | Unique `serialNumber`, `fingerprintSha256`, X.509 PEM & status (`ACTIVE` / `REVOKED` / `EXPIRED`) |
| 3 | `organisations` | Unique `registrationCode`, `2dsphere` GeoJSON `location`, `licenceDocuments`, `reputationScore`, `escrowBalance` |
| 4 | `registrationRequests` | `organisationId`, `requestedRole`, `status`, compliance checklist & rejection reason |
| 5 | `medicines` | Unique `gtin`, `{ manufacturerId, name }`, `coldChainRequired`, configurable `storageLimits` |
| 6 | `batches` | Unique `batchNumber`, `poseidonCommitment`, `zkpProofId`, `fabricTxId` |
| 7 | `medicineUnits` | Unique `uuid`, `{ batchId, status }`, `{ currentOwnerId, status }`, QR signature, `ownershipHistory` |
| 8 | `shipments` | Unique `shipmentNumber`, `{ senderOrganisationId, status }`, `{ receiverOrganisationId, status }`, EPCIS ID |
| 9 | `inventory` | Unique `{ organisationId, batchId, medicineId }`, `quantityOnHand`, `administeredQuantity`, `soldQuantity` |
| 10 | `patients` | Unique `pseudonymousId`, `hospitalId` tenant key, `hkdfSaltHex` (`select: false`), `AES-256-GCM` demographics |
| 11 | `patientRecords` | `{ patientId, version }`, `{ hospitalId, recordType, createdAt }`, append-only chain, `recordSha256`, `merkleProof` |
| 12 | `prescriptions` | Unique `prescriptionNumber`, `hospitalId`, `PRESCRIBED` / `PREPARED` / `ADMINISTERED` / `CANCELLED`, FHIR `MedicationRequest` |
| 13 | `medicationDispenses` | Unique `dispenseNumber` & `unitId` (prevents reuse), FHIR `MedicationDispense` |
| 14 | `medicationAdministrations` | `hospitalId`, `prescriptionId`, `unitUuid`, FHIR `MedicationAdministration` |
| 15 | `patientConsents` | `hospitalId`, `patientId`, `granteeOrganisationId`, `status`, `expiresAt` |
| 16 | `scanTelemetry` | **`2dsphere` GeoJSON `location`**, `{ isSuspicious, scannedAt }`, `verdict`, `clusterId` |
| 17 | `nfcDevices` | Unique `tagUid` & `unitId`, Ed25519 `publicKeyHex` & PEM |
| 18 | `nfcChallenges` | Unique `nonceHex`, replay-protected `PENDING` / `VERIFIED` / `FAILED` / `EXPIRED` |
| 19 | `hashChainPins` | Unique `unitId`, `anchorHashHex`, `isConsumed`, `replayAttempts` |
| 20 | `zkpProofs` | `batchId`, `poseidonCommitment`, `publicSignals`, `proof`, `verified` |
| 21 | `coldChainReadings` | `{ shipmentId, recordedAt }`, `cusumPos`, `cusumNeg`, `ewmaTemp`, `isBriefSpike`, `isSustainedBreach` |
| 22 | `slaViolations` | `shipmentId`, `distributorId`, `violationType`, `penaltyPoints`, `slashAmount` |
| 23 | `escrowRecords` | Unique `shipmentId`, `lockedAmount`, `releasedAmount`, `slashedAmount`, `status` |
| 24 | `recalls` | Unique `recallNumber`, `batchId`, `affectedUnitIds`, `severity`, `impactedPatientsCount` |
| 25 | `notifications` | `{ recipientUserId, isRead, createdAt }`, `channelsSent` |
| 26 | `auditLogs` | `{ createdAt: -1 }`, SHA-256 hash chain (`previousLogSha256` -> `entrySha256`), `purpose`, `lawfulBasis` |
| 27 | `merkleBatches` | Unique `batchCode`, `merkleRoot`, `leafHashes`, `fabricTxId` |
| 28 | `advisories` | **`2dsphere` GeoJSON `centerLocation`**, `radiusKm`, `advisoryType`, `status` |
| 29 | `aiScanResults` | `unitUuid`, `anomalyScore`, `classification`, `heatmapDataUrl`, `advisoryDisclaimer` |
