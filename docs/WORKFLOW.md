# MEDVERIFY — End-to-End Operational Workflows

## 1. Supply-Chain & Anti-Counterfeiting Workflow

```mermaid
sequenceDiagram
    participant M as Manufacturer
    participant G as Government Authority
    participant D as Distributor
    participant P as Pharmacy / Hospital
    participant C as Consumer
    participant F as Hyperledger Fabric

    M->>G: Register Organisation + Upload Licence
    G->>M: Approve + Issue X.509 Certificate
    M->>F: createBatch() + ZKP Plonk Compliance Proof
    M->>F: registerUnit() (UUID + QR + Ed25519 NFC + Hash PIN)
    M->>D: Create Shipment (GS1 EPCIS 2.0 + Lock SLA Escrow)
    D->>F: verifyShipmentOnBlockchain() + receiveShipment()
    Note over D,F: CUSUM/EWMA Cold-Chain Check -> Release or Slash Escrow
    D->>P: Transfer Stock (Approved Facilities Only)
    P->>F: receiveShipment()
    P->>F: 10-Step Dispense Gate -> markUnitSold() (SOLD Lock)
    C->>F: Public QR Verify + NFC Challenge + Hash PIN + claimByConsumer()
```

## 2. Hospital EHR & Medication Administration Inventory Rule

1. Patient registers -> assigned pseudonymous `PID-...` + 16-byte HKDF salt; demographics encrypted via `AES-256-GCM`.
2. Clinician writes `CONSULTATION`, `DIAGNOSIS`, or `LAB_REPORT` -> append-only version `v1, v2, ...`, SHA-256 hash stored on `patientRecordContract`.
3. Periodic Merkle batching anchors `merkleRoot` onto Fabric; any individual record verifies inclusion via `verifyMerkleProof()`.
4. **Prescription Creation (`PRESCRIBED`)**: Creates HL7 FHIR R4 `MedicationRequest` and **never** decrements hospital inventory.
5. **Medication Administration (`ADMINISTERED`)**: Decrements hospital inventory by 1, records `MedicationAdministration` (FHIR R4), and anchors dispense on Fabric.
