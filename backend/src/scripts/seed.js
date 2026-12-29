import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import {
  ROLES,
  ORG_APPROVAL_STATUS,
  UNIT_STATUS,
  VERIFICATION_VERDICTS,
  PRESCRIPTION_STATES,
  NOTIFICATION_EVENTS
} from '../config/constants.js';
import {
  User,
  Organisation,
  RegistrationRequest,
  Certificate,
  Medicine,
  Batch,
  MedicineUnit,
  Shipment,
  Inventory,
  Patient,
  PatientRecord,
  Prescription,
  MedicationDispense,
  MedicationAdministration,
  PatientConsent,
  ScanTelemetry,
  NfcDevice,
  NfcChallenge,
  HashChainPin,
  ZkpProof,
  ColdChainReading,
  SlaViolation,
  EscrowRecord,
  Recall,
  Notification,
  AuditLog,
  MerkleBatch,
  Advisory,
  AiScanResult
} from '../models/index.js';
import { issueOrganisationCertificate } from '../services/x509Service.js';
import { generateEd25519NfcKeypair } from '../services/nfcService.js';
import { generateHashChain } from '../services/hashChainService.js';
import { encryptPatientPayload } from '../services/ehrCryptoService.js';
import { buildMerkleTree } from '../services/merkleService.js';
import { computeCusumAndEwmaStep } from '../services/coldChainService.js';
import { computePoseidonHash, generateBatchComplianceProof } from '../services/zkpService.js';
import { buildFhirPatientResource, buildFhirMedicationRequest, buildFhirMedicationDispense } from '../services/fhirService.js';
import { buildEpcisObjectEvent } from '../services/epcisService.js';
import { fabricService } from '../services/fabricService.js';

const DEMO_PASSWORD = 'MedVerify@2026!';

async function seed() {
  // Ensure dev ledger works cleanly during standalone seed when Fabric peers aren't running
  if (env.fabricMode === 'gateway') {
    process.env.FABRIC_MODE = 'local-dev-ledger';
  }
  await connectDatabase();

  console.log('Clearing existing demo collections...');
  await Promise.all([
    User.deleteMany({}),
    Organisation.deleteMany({}),
    RegistrationRequest.deleteMany({}),
    Certificate.deleteMany({}),
    Medicine.deleteMany({}),
    Batch.deleteMany({}),
    MedicineUnit.deleteMany({}),
    Shipment.deleteMany({}),
    Inventory.deleteMany({}),
    Patient.deleteMany({}),
    PatientRecord.deleteMany({}),
    Prescription.deleteMany({}),
    MedicationDispense.deleteMany({}),
    MedicationAdministration.deleteMany({}),
    PatientConsent.deleteMany({}),
    ScanTelemetry.deleteMany({}),
    NfcDevice.deleteMany({}),
    NfcChallenge.deleteMany({}),
    HashChainPin.deleteMany({}),
    ZkpProof.deleteMany({}),
    ColdChainReading.deleteMany({}),
    SlaViolation.deleteMany({}),
    EscrowRecord.deleteMany({}),
    Recall.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
    MerkleBatch.deleteMany({}),
    Advisory.deleteMany({}),
    AiScanResult.deleteMany({})
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Organisations (FICTIONAL DEMO ENTITIES)
  const orgSpecs = [
    {
      name: 'MediCraft Pharmaceuticals (Fictional Demo)',
      registrationCode: 'DEMO-MFG-001',
      role: ROLES.MANUFACTURER,
      email: 'manufacturer@medicraft.demo',
      userFullName: 'Arjun Menon (MediCraft QA)',
      coords: [77.7172, 11.3410],
      city: 'Erode'
    },
    {
      name: 'SwiftMed Distributors (Fictional Demo)',
      registrationCode: 'DEMO-DST-002',
      role: ROLES.DISTRIBUTOR,
      email: 'distributor@swiftmed.demo',
      userFullName: 'Kavya Nair (SwiftMed Ops)',
      coords: [76.9558, 11.0168],
      city: 'Coimbatore'
    },
    {
      name: 'HealthFirst Pharmacy (Fictional Demo)',
      registrationCode: 'DEMO-PHM-003',
      role: ROLES.PHARMACY,
      email: 'pharmacy@healthfirst.demo',
      userFullName: 'Karthik Subramanian (HealthFirst RPh)',
      coords: [77.7274, 11.3428],
      city: 'Erode'
    },
    {
      name: 'CityCare General Hospital (Fictional Demo)',
      registrationCode: 'DEMO-HSP-004',
      role: ROLES.HOSPITAL,
      email: 'hospital@citycare.demo',
      userFullName: 'Dr. Meera Krishnan (CityCare CMO)',
      coords: [77.7120, 11.3490],
      city: 'Erode'
    },
    {
      name: 'CDSCO Demo Authority (Fictional Demo)',
      registrationCode: 'DEMO-GOV-005',
      role: ROLES.GOVERNMENT,
      email: 'regulator@cdsco.demo',
      userFullName: 'Dr. Vikramaditya Rao (CDSCO Inspector)',
      coords: [77.2090, 28.6139],
      city: 'New Delhi'
    }
  ];

  const orgMap = {};
  const userMap = {};

  for (const spec of orgSpecs) {
    const org = await Organisation.create({
      name: spec.name,
      registrationCode: spec.registrationCode,
      role: spec.role,
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED,
      email: spec.email,
      phone: '+91 9000000001',
      address: { line1: '100 Fictional Demo Ave', city: spec.city, state: 'Tamil Nadu', country: 'India' },
      location: { type: 'Point', coordinates: spec.coords },
      licenceDocuments: [
        {
          docType: 'REGULATORY_LICENCE_DEMO',
          licenceNumber: `LIC-${spec.registrationCode}`,
          fileName: 'fictional-demo-licence.pdf',
          filePath: 'uploads/licences/demo.pdf',
          sha256Hash: crypto.createHash('sha256').update(spec.registrationCode).digest('hex')
        }
      ],
      reputationScore: 98,
      escrowBalance: 50000
    });

    const user = await User.create({
      fullName: spec.userFullName,
      email: spec.email,
      passwordHash,
      role: spec.role,
      organisationId: org._id,
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED
    });

    const certData = issueOrganisationCertificate({
      commonName: `${spec.registrationCode.toLowerCase()}.medverify.demo`,
      role: spec.role,
      organisationName: spec.name
    });
    const cert = await Certificate.create({
      organisationId: org._id,
      userId: user._id,
      ...certData
    });
    org.activeCertificateId = cert._id;
    await org.save();
    user.certificateId = cert._id;
    await user.save();

    await RegistrationRequest.create({
      organisationId: org._id,
      applicantUserId: user._id,
      requestedRole: spec.role,
      status: ORG_APPROVAL_STATUS.APPROVED,
      decisionNotes: 'Approved during fictional demonstration seed'
    });

    orgMap[spec.role] = org;
    userMap[spec.role] = user;
  }

  // Pending applicant demo org for Government approval workflow test
  const pendingOrg = await Organisation.create({
    name: 'ApexCare Meds (Pending Approval Demo)',
    registrationCode: 'DEMO-PHM-PENDING',
    role: ROLES.PHARMACY,
    approvalStatus: ORG_APPROVAL_STATUS.PENDING,
    email: 'pending@apexcare.demo',
    phone: '+91 9000000099',
    address: { line1: '12 Market Road', city: 'Salem', state: 'Tamil Nadu', country: 'India' },
    location: { type: 'Point', coordinates: [78.1460, 11.6643] }
  });
  const pendingUser = await User.create({
    fullName: 'Pending Pharmacy Applicant',
    email: 'pending@apexcare.demo',
    passwordHash,
    role: ROLES.PHARMACY,
    organisationId: pendingOrg._id,
    approvalStatus: ORG_APPROVAL_STATUS.PENDING
  });
  await RegistrationRequest.create({
    organisationId: pendingOrg._id,
    applicantUserId: pendingUser._id,
    requestedRole: ROLES.PHARMACY,
    status: ORG_APPROVAL_STATUS.PENDING
  });

  // Consumer user
  const consumerUser = await User.create({
    fullName: 'Ananya Sharma (Demo Consumer)',
    email: 'consumer@medverify.demo',
    passwordHash,
    role: ROLES.CONSUMER,
    approvalStatus: ORG_APPROVAL_STATUS.APPROVED
  });

  // 2. Medicines
  const amox = await Medicine.create({
    manufacturerId: orgMap.MANUFACTURER._id,
    name: 'MediMox 500',
    genericName: 'Amoxicillin Trihydrate',
    gtin: '08901234567890',
    dosageForm: 'CAPSULE',
    strength: '500 mg',
    composition: 'Amoxicillin Trihydrate IP 500mg',
    requiresPrescription: true,
    coldChainRequired: false,
    storageLimits: { minTempC: 15, maxTempC: 25, minHumidityPct: 30, maxHumidityPct: 65 }
  });

  const insulin = await Medicine.create({
    manufacturerId: orgMap.MANUFACTURER._id,
    name: 'GlucoShield ColdVial',
    genericName: 'Insulin Glargine',
    gtin: '08901234567891',
    dosageForm: 'INJECTION',
    strength: '100 IU/mL',
    composition: 'Recombinant Insulin Glargine 100 IU/mL',
    requiresPrescription: true,
    coldChainRequired: true,
    storageLimits: { minTempC: 2, maxTempC: 8, minHumidityPct: 35, maxHumidityPct: 60 }
  });

  // 3. Batches (Normal + Expired + Recalled + ZKP Verified + ZKP Failed)
  const batchGenuine = await Batch.create({
    batchNumber: 'MC-AMX-2026-01',
    medicineId: amox._id,
    manufacturerId: orgMap.MANUFACTURER._id,
    manufactureDate: new Date('2026-01-15'),
    expiryDate: new Date('2028-12-31'),
    plannedQuantity: 20,
    registeredUnitsCount: 6,
    complianceStatus: 'VERIFIED',
    zkpVerified: true,
    fabricTxId: 'fabtx-seed-batch-amx01',
    metadata: { facilityCode: 'FAC-ERODE-01', qaInspector: 'Arjun Menon', potencyPct: 99.4 }
  });

  // Generate real Circom Plonk ZKP for batchGenuine
  try {
    const zkpRes = await generateBatchComplianceProof({
      batchSecretSalt: '987654321012345',
      potencyScaled: 994,
      storageTempScaled: 200,
      unitCostPrivate: 1120,
      licenceValidFlag: 1,
      minPotencyScaled: 950,
      minTempScaled: 150,
      maxTempScaled: 250,
      manufactureTs: Math.floor(batchGenuine.manufactureDate.getTime() / 1000),
      expiryTs: Math.floor(batchGenuine.expiryDate.getTime() / 1000)
    });
    const zkpDoc = await ZkpProof.create({
      batchId: batchGenuine._id,
      batchNumber: batchGenuine.batchNumber,
      manufacturerId: orgMap.MANUFACTURER._id,
      protocol: zkpRes.protocol,
      poseidonCommitment: zkpRes.poseidonCommitment,
      publicSignals: zkpRes.publicSignals,
      proof: zkpRes.proof,
      verified: zkpRes.verified,
      verifiedAt: new Date(),
      verificationDetails: 'Seeded real Circom Plonk proof verified successfully',
      fabricTxId: 'fabtx-seed-zkp-01'
    });
    batchGenuine.poseidonCommitment = zkpRes.poseidonCommitment;
    batchGenuine.zkpProofId = zkpDoc._id;
    await batchGenuine.save();
  } catch (err) {
    console.warn('Skipping real ZKP proof during seed:', err.message);
  }

  const batchCold = await Batch.create({
    batchNumber: 'MC-INS-2026-02',
    medicineId: insulin._id,
    manufacturerId: orgMap.MANUFACTURER._id,
    manufactureDate: new Date('2026-02-01'),
    expiryDate: new Date('2027-08-31'),
    plannedQuantity: 10,
    registeredUnitsCount: 4,
    poseidonCommitment: await computePoseidonHash([1111, 985, 50, 4200, 1]),
    complianceStatus: 'VERIFIED',
    zkpVerified: true,
    fabricTxId: 'fabtx-seed-batch-ins02'
  });

  const batchExpired = await Batch.create({
    batchNumber: 'MC-AMX-2023-EXP',
    medicineId: amox._id,
    manufacturerId: orgMap.MANUFACTURER._id,
    manufactureDate: new Date('2023-01-01'),
    expiryDate: new Date('2024-12-31'),
    plannedQuantity: 5,
    registeredUnitsCount: 1,
    complianceStatus: 'FAILED',
    zkpVerified: false,
    fabricTxId: 'fabtx-seed-batch-exp'
  });

  // Failed ZKP record for abnormal case
  await ZkpProof.create({
    batchId: batchExpired._id,
    batchNumber: batchExpired.batchNumber,
    manufacturerId: orgMap.MANUFACTURER._id,
    protocol: 'plonk',
    poseidonCommitment: await computePoseidonHash([2222, 810, 350, 900, 0]),
    publicSignals: ['0'],
    proof: { simulatedInvalid: true },
    verified: false,
    verificationDetails: 'Abnormal test case: expired batch potency below regulatory threshold',
    fabricTxId: 'fabtx-seed-zkp-failed'
  });

  // 4. Units (Genuine, Sold, Administered, Recalled, Expired, Duplicate, Claimed)
  async function mintUnit({
    uuid,
    serialCode,
    batch,
    med,
    ownerOrg,
    ownerRole,
    status,
    expiryDate,
    isRecalled = false,
    scanCount = 0,
    pinConsumed = false,
    claimedBy = null
  }) {
    const nfcKeys = generateEd25519NfcKeypair();
    const hc = generateHashChain(5);
    const qrHash = crypto.createHash('sha256').update(uuid).digest('hex');
    const qrSig = crypto.createHmac('sha256', env.jwtAccessSecret).update(uuid).digest('hex');
    const qrImg = await QRCode.toDataURL(`${env.frontendUrl}/verify?uuid=${uuid}`);

    const unit = await MedicineUnit.create({
      uuid,
      serialCode,
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      medicineId: med._id,
      manufacturerId: orgMap.MANUFACTURER._id,
      currentOwnerId: ownerOrg._id,
      currentOwnerRole: ownerRole,
      status,
      expiryDate,
      qrPayloadHash: qrHash,
      qrSignature: qrSig,
      qrImageDataUrl: qrImg,
      nfcPublicKeyHex: nfcKeys.publicKeyHex,
      isRecalled,
      scanCount,
      claimedByConsumerId: claimedBy,
      claimedAt: claimedBy ? new Date() : null,
      soldAt: status === UNIT_STATUS.SOLD ? new Date() : null,
      fabricTxId: `fabtx-unit-${serialCode}`,
      ownershipHistory: [
        {
          actorOrganisationId: orgMap.MANUFACTURER._id,
          actorName: orgMap.MANUFACTURER.name,
          actorRole: 'MANUFACTURER',
          action: 'UNIT_REGISTERED',
          txId: `fabtx-unit-${serialCode}`
        }
      ]
    });

    const nfcDev = await NfcDevice.create({
      tagUid: `NFC-${uuid.slice(0, 8).toUpperCase()}`,
      unitId: unit._id,
      unitUuid: uuid,
      manufacturerId: orgMap.MANUFACTURER._id,
      publicKeyHex: nfcKeys.publicKeyHex,
      publicKeyPem: nfcKeys.publicKeyPem,
      simulatorEncryptedPrivateKeyPem: nfcKeys.encryptedPrivateKeyPem,
      isSimulator: true,
      failedAttempts: status === UNIT_STATUS.MANUFACTURED ? 0 : 1
    });

    const pinDoc = await HashChainPin.create({
      unitId: unit._id,
      unitUuid: uuid,
      chainLength: hc.chainLength,
      currentIndex: hc.chainLength,
      anchorHashHex: hc.anchorHashHex,
      encryptedSeedHex: hc.encryptedSeedHex,
      isConsumed: pinConsumed,
      replayAttempts: pinConsumed ? 1 : 0
    });

    unit.nfcDeviceId = nfcDev._id;
    unit.hashChainPinId = pinDoc._id;
    await unit.save();

    return { unit, scratchPin: hc.scratchPin };
  }

  const uGenuine = await mintUnit({
    uuid: '11111111-1111-4111-8111-111111111111',
    serialCode: 'MV-AMX-GENUINE-01',
    batch: batchGenuine,
    med: amox,
    ownerOrg: orgMap.PHARMACY,
    ownerRole: 'PHARMACY',
    status: UNIT_STATUS.AT_PHARMACY,
    expiryDate: batchGenuine.expiryDate,
    scanCount: 1
  });

  const uDuplicate = await mintUnit({
    uuid: '22222222-2222-4222-8222-222222222222',
    serialCode: 'MV-AMX-DUPLICATE-02',
    batch: batchGenuine,
    med: amox,
    ownerOrg: orgMap.DISTRIBUTOR,
    ownerRole: 'DISTRIBUTOR',
    status: UNIT_STATUS.AT_DISTRIBUTOR,
    expiryDate: batchGenuine.expiryDate,
    scanCount: 12
  });

  const uSold = await mintUnit({
    uuid: '33333333-3333-4333-8333-333333333333',
    serialCode: 'MV-AMX-SOLD-03',
    batch: batchGenuine,
    med: amox,
    ownerOrg: orgMap.PHARMACY,
    ownerRole: 'PHARMACY',
    status: UNIT_STATUS.SOLD,
    expiryDate: batchGenuine.expiryDate,
    pinConsumed: true
  });

  const uHospital = await mintUnit({
    uuid: '44444444-4444-4444-8444-444444444444',
    serialCode: 'MV-INS-HOSP-01',
    batch: batchCold,
    med: insulin,
    ownerOrg: orgMap.HOSPITAL,
    ownerRole: 'HOSPITAL',
    status: UNIT_STATUS.AT_HOSPITAL,
    expiryDate: batchCold.expiryDate
  });

  const uRecalled = await mintUnit({
    uuid: '55555555-5555-4555-8555-555555555555',
    serialCode: 'MV-INS-RECALL-02',
    batch: batchCold,
    med: insulin,
    ownerOrg: orgMap.HOSPITAL,
    ownerRole: 'HOSPITAL',
    status: UNIT_STATUS.RECALLED,
    expiryDate: batchCold.expiryDate,
    isRecalled: true
  });

  const uExpired = await mintUnit({
    uuid: '66666666-6666-4666-8666-666666666666',
    serialCode: 'MV-AMX-EXPIRED-01',
    batch: batchExpired,
    med: amox,
    ownerOrg: orgMap.PHARMACY,
    ownerRole: 'PHARMACY',
    status: UNIT_STATUS.EXPIRED,
    expiryDate: batchExpired.expiryDate
  });

  const uClaimed = await mintUnit({
    uuid: '77777777-7777-4777-8777-777777777777',
    serialCode: 'MV-AMX-CLAIMED-04',
    batch: batchGenuine,
    med: amox,
    ownerOrg: orgMap.PHARMACY,
    ownerRole: 'PHARMACY',
    status: UNIT_STATUS.CLAIMED_BY_CONSUMER,
    expiryDate: batchGenuine.expiryDate,
    claimedBy: consumerUser._id,
    pinConsumed: true
  });

  // Inventories
  await Inventory.create([
    {
      organisationId: orgMap.PHARMACY._id,
      organisationRole: 'PHARMACY',
      medicineId: amox._id,
      batchId: batchGenuine._id,
      availableUnitIds: [uGenuine.unit._id],
      quantityOnHand: 1,
      soldQuantity: 2,
      expiryDate: batchGenuine.expiryDate
    },
    {
      organisationId: orgMap.DISTRIBUTOR._id,
      organisationRole: 'DISTRIBUTOR',
      medicineId: amox._id,
      batchId: batchGenuine._id,
      availableUnitIds: [uDuplicate.unit._id],
      quantityOnHand: 1,
      expiryDate: batchGenuine.expiryDate
    },
    {
      organisationId: orgMap.HOSPITAL._id,
      organisationRole: 'HOSPITAL',
      medicineId: insulin._id,
      batchId: batchCold._id,
      availableUnitIds: [uHospital.unit._id],
      quantityOnHand: 1,
      administeredQuantity: 1,
      expiryDate: batchCold.expiryDate
    }
  ]);

  // 5. Shipments, Cold-Chain CUSUM/EWMA Readings, SLA Violations & Escrow
  const shipment = await Shipment.create({
    shipmentNumber: 'SHP-DEMO-2026-01',
    senderOrganisationId: orgMap.MANUFACTURER._id,
    receiverOrganisationId: orgMap.DISTRIBUTOR._id,
    receiverRole: 'DISTRIBUTOR',
    batchId: batchCold._id,
    unitIds: [uHospital.unit._id, uRecalled.unit._id],
    unitUuids: [uHospital.unit.uuid, uRecalled.unit.uuid],
    carrierName: 'SwiftMed CryoFleet',
    vehicleId: 'TN-33-CRYO-07',
    coldChainEnabled: true,
    storageLimits: insulin.storageLimits,
    status: 'VERIFIED_RECEIPT',
    dispatchedAt: new Date(Date.now() - 6 * 3600_000),
    receivedAt: new Date(Date.now() - 2 * 3600_000),
    blockchainVerified: true,
    slaScore: 78.5,
    fabricTxId: 'fabtx-seed-ship-01'
  });

  const escrow = await EscrowRecord.create({
    shipmentId: shipment._id,
    payerOrganisationId: orgMap.MANUFACTURER._id,
    stakeholderOrganisationId: orgMap.DISTRIBUTOR._id,
    lockedAmount: 10000,
    slashedAmount: 2000,
    releasedAmount: 8000,
    slaCompliancePct: 78.5,
    reputationDelta: -3,
    status: 'PARTIALLY_SLASHED',
    fabricTxId: 'fabtx-seed-escrow-01',
    settledAt: new Date()
  });
  shipment.escrowRecordId = escrow._id;
  await shipment.save();

  const tempSeries = [4.2, 4.5, 4.8, 10.5, 5.0, 9.6, 10.4, 11.2, 11.9];
  let cPos = 0;
  let cNeg = 0;
  let ewT = null;
  let ewH = null;
  const rawPrev = [];
  for (let i = 0; i < tempSeries.length; i++) {
    const t = tempSeries[i];
    const hum = 48 + i;
    const step = computeCusumAndEwmaStep({
      readingTemp: t,
      readingHumidity: hum,
      minTempC: 2,
      maxTempC: 8,
      prevCusumPos: cPos,
      prevCusumNeg: cNeg,
      prevEwmaTemp: ewT,
      prevEwmaHumidity: ewH,
      recentRawTemps: rawPrev
    });
    cPos = step.cusumPos;
    cNeg = step.cusumNeg;
    ewT = step.ewmaTemp;
    ewH = step.ewmaHumidity;
    rawPrev.push(t);
    await ColdChainReading.create({
      shipmentId: shipment._id,
      organisationId: orgMap.DISTRIBUTOR._id,
      sensorId: 'DEMO-TEMP-NODE-01',
      temperatureC: t,
      humidityPct: hum,
      cusumPos: step.cusumPos,
      cusumNeg: step.cusumNeg,
      ewmaTemp: step.ewmaTemp,
      ewmaHumidity: step.ewmaHumidity,
      isBriefSpike: step.isBriefSpike,
      isSustainedBreach: step.isSustainedBreach,
      recordedAt: new Date(Date.now() - (tempSeries.length - i) * 180_000)
    });
  }

  await SlaViolation.create({
    shipmentId: shipment._id,
    distributorId: orgMap.DISTRIBUTOR._id,
    violationType: 'CUSUM_TEMP_DRIFT',
    severity: 'CRITICAL',
    metricValue: 11.9,
    thresholdValue: 8.0,
    penaltyPoints: 15,
    slashAmount: 2000,
    details: 'Sustained temperature excursion above 8.0C during Coimbatore transit leg',
    fabricTxId: 'fabtx-seed-sla-01'
  });

  // 6. Hospital Patient, Encrypted EHR, Merkle Batch, Prescription, Administration, Consent
  const pseudoId = 'PID-DEMO-2026-001';
  const saltHex = crypto.randomBytes(16).toString('hex');
  const demoEnc = encryptPatientPayload(
    {
      fullName: 'Ramesh Natarajan (Fictional Patient)',
      dateOfBirth: '1978-08-22',
      gender: 'Male',
      phone: '+91 9000011122',
      address: '15 Fictional Hospital Lane, Erode',
      emergencyContact: '+91 9000011123'
    },
    saltHex,
    pseudoId,
    'medverify-patient-demographics-v1'
  );
  const patient = await Patient.create({
    hospitalId: orgMap.HOSPITAL._id,
    pseudonymousId: pseudoId,
    hkdfSaltHex: saltHex,
    encryptedDemographics: {
      ciphertextB64: demoEnc.encryptedPayload.ciphertextB64,
      ivB64: demoEnc.encryptedPayload.ivB64,
      authTagB64: demoEnc.encryptedPayload.authTagB64,
      alg: 'AES-256-GCM'
    },
    demographicsSha256: demoEnc.recordSha256,
    ageBand: '45-55',
    bloodGroup: 'B+',
    admissionStatus: 'ADMITTED',
    ward: 'Endocrinology Ward 1',
    bedNumber: 'EW-102',
    admittedAt: new Date(),
    createdBy: userMap.HOSPITAL._id
  });
  patient.fhirPatientResourceId = buildFhirPatientResource(patient).id;
  await patient.save();

  const ehr1 = encryptPatientPayload(
    { summary: 'Type 2 Diabetes Glycemic Review', primaryCode: 'E11.9', clinicalNotes: 'Fasting glucose 184 mg/dL.' },
    saltHex,
    pseudoId,
    'medverify-ehr-diagnosis-v1'
  );
  const rec1 = await PatientRecord.create({
    hospitalId: orgMap.HOSPITAL._id,
    patientId: patient._id,
    pseudonymousId: pseudoId,
    recordType: 'DIAGNOSIS',
    version: 1,
    encryptedPayload: ehr1.encryptedPayload,
    recordSha256: ehr1.recordSha256,
    authoredBy: userMap.HOSPITAL._id,
    fabricTxId: 'fabtx-seed-ehr-v1'
  });

  const tree = buildMerkleTree([rec1.recordSha256]);
  const merkleBatch = await MerkleBatch.create({
    batchCode: 'MRK-DEMO-01',
    hospitalId: orgMap.HOSPITAL._id,
    recordIds: [rec1._id],
    leafHashes: [rec1.recordSha256],
    merkleRoot: tree.root,
    anchoredOnFabric: true,
    fabricTxId: 'fabtx-seed-merkle-01',
    anchoredAt: new Date(),
    createdBy: userMap.HOSPITAL._id
  });
  rec1.merkleBatchId = merkleBatch._id;
  rec1.merkleProof = tree.proofs[0];
  rec1.anchoredOnFabric = true;
  await rec1.save();

  const rxOpen = await Prescription.create({
    prescriptionNumber: 'RX-DEMO-OPEN-01',
    hospitalId: orgMap.HOSPITAL._id,
    patientId: patient._id,
    pseudonymousId: pseudoId,
    prescribedBy: userMap.HOSPITAL._id,
    medicineId: amox._id,
    dosageInstruction: '500mg capsule twice daily for 5 days',
    quantityPrescribed: 1,
    status: PRESCRIPTION_STATES.PRESCRIBED,
    validUntil: new Date(Date.now() + 30 * 86400_000)
  });
  rxOpen.fhirMedicationRequest = buildFhirMedicationRequest({
    prescription: rxOpen,
    medicine: amox,
    patientPseudoId: pseudoId
  });
  await rxOpen.save();

  await MedicationDispense.create({
    dispenseNumber: 'DSP-DEMO-01',
    pharmacyId: orgMap.PHARMACY._id,
    dispensedBy: userMap.PHARMACY._id,
    unitId: uSold.unit._id,
    unitUuid: uSold.unit.uuid,
    medicineId: amox._id,
    batchId: batchGenuine._id,
    patientPseudonymousId: pseudoId,
    fhirMedicationDispense: buildFhirMedicationDispense({
      dispense: { dispenseNumber: 'DSP-DEMO-01', dispensedAt: new Date() },
      medicine: amox,
      unitUuid: uSold.unit.uuid,
      patientPseudoId: pseudoId
    }),
    verificationSnapshot: {
      uuidValid: true,
      blockchainAuthentic: true,
      notExpired: true,
      notRecalled: true,
      notDuplicate: true,
      notPreviouslySold: true,
      prescriptionValidated: true
    },
    fabricTxId: 'fabtx-seed-disp-01'
  });

  await MedicationAdministration.create({
    hospitalId: orgMap.HOSPITAL._id,
    prescriptionId: rxOpen._id,
    patientId: patient._id,
    pseudonymousId: pseudoId,
    medicineId: insulin._id,
    batchId: batchCold._id,
    unitId: uRecalled.unit._id,
    unitUuid: uRecalled.unit.uuid,
    administeredBy: userMap.HOSPITAL._id,
    route: 'SUBCUTANEOUS',
    doseGiven: '10 IU'
  });

  await PatientConsent.create({
    hospitalId: orgMap.HOSPITAL._id,
    patientId: patient._id,
    pseudonymousId: pseudoId,
    granteeOrganisationId: orgMap.GOVERNMENT._id,
    granteeRole: ROLES.GOVERNMENT,
    purpose: 'Post-market recall pharmacovigilance',
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() + 30 * 86400_000),
    fabricTxId: 'fabtx-seed-consent-01'
  });

  // 7. Recall + Recall-to-patient impact
  const recall = await Recall.create({
    recallNumber: 'RCL-DEMO-2026-01',
    medicineId: insulin._id,
    batchId: batchCold._id,
    affectedUnitIds: [uRecalled.unit._id],
    affectedUnitUuids: [uRecalled.unit.uuid],
    scope: 'UNIT',
    severity: 'CLASS_I_CRITICAL',
    reason: 'Cold-chain thermal drift flagged on selected vials',
    issuedByUserId: userMap.GOVERNMENT._id,
    issuedByRole: ROLES.GOVERNMENT,
    notifiedOrganisationsCount: 3,
    impactedPatientsCount: 1,
    fabricTxId: 'fabtx-seed-recall-01'
  });
  uRecalled.unit.recallId = recall._id;
  await uRecalled.unit.save();

  // 8. Scan Telemetry (ST-DBSCAN Cluster in Erode + Noise in Chennai)
  const clusterPoints = [
    [77.7172, 11.3410],
    [77.7210, 11.3450],
    [77.7130, 11.3380],
    [77.7250, 11.3490],
    [77.7090, 11.3340]
  ];
  for (let i = 0; i < clusterPoints.length; i++) {
    await ScanTelemetry.create({
      unitUuid: uDuplicate.unit.uuid,
      unitId: uDuplicate.unit._id,
      batchId: batchGenuine._id,
      medicineId: amox._id,
      verdict: i % 2 === 0 ? VERIFICATION_VERDICTS.DUPLICATE : VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
      isSuspicious: true,
      scanType: i === 2 ? 'NFC' : 'QR',
      location: { type: 'Point', coordinates: clusterPoints[i] },
      city: 'Erode (Demo Cluster)',
      state: 'Tamil Nadu',
      notes: 'Seeded suspicious scan cluster point',
      scannedAt: new Date(Date.now() - i * 3600_000)
    });
  }
  await ScanTelemetry.create({
    unitUuid: '99999999-9999-4999-8999-999999999999',
    verdict: VERIFICATION_VERDICTS.INVALID,
    isSuspicious: true,
    scanType: 'QR',
    location: { type: 'Point', coordinates: [80.2707, 13.0827] },
    city: 'Chennai (Noise Outlier)',
    state: 'Tamil Nadu',
    notes: 'Seeded isolated invalid scan'
  });

  await Advisory.create({
    advisoryCode: 'ADV-DEMO-ERODE-01',
    title: 'Counterfeit Duplicate Cluster Advisory — Erode Demo Zone',
    advisoryType: 'COUNTERFEIT_HOTSPOT',
    severity: 'CRITICAL',
    message: 'Elevated duplicate QR scans detected around Erode Demo Zone. Verify via Ed25519 NFC and scratch PIN.',
    centerLocation: { type: 'Point', coordinates: [77.7172, 11.3410] },
    radiusKm: 15,
    clusterPointCount: 5,
    affectedRegionLabel: 'Erode Demo Sector, Tamil Nadu',
    issuedBy: userMap.GOVERNMENT._id,
    expiresAt: new Date(Date.now() + 30 * 86400_000)
  });

  await AiScanResult.create({
    unitUuid: uDuplicate.unit.uuid,
    unitId: uDuplicate.unit._id,
    medicineId: amox._id,
    uploadedByUserId: consumerUser._id,
    imagePath: 'datasets/samples/sample_tampered_seal.png',
    modelName: 'PatchCore-ONNX-FewShot-v1',
    anomalyScore: 0.78,
    threshold: 0.55,
    classification: 'ANOMALY_SUSPECTED',
    suspectedDefects: ['Seal tampering / holographic anomaly']
  });

  await Notification.create({
    recipientRole: ROLES.GOVERNMENT,
    eventType: NOTIFICATION_EVENTS.RECALL,
    severity: 'CRITICAL',
    title: 'Seeded Recall & Cold-Chain Alert Active',
    message: 'Demo recall RCL-DEMO-2026-01 and ST-DBSCAN cluster advisory seeded for inspection.'
  });

  await fabricService.submitTransaction(
    env.fabricDrugChaincode,
    'registerUnit',
    [uGenuine.unit.uuid, batchGenuine.batchNumber, String(orgMap.MANUFACTURER._id), amox.name, batchGenuine.expiryDate.toISOString(), uGenuine.unit.nfcPublicKeyHex, ''],
    { userId: String(userMap.MANUFACTURER._id) }
  );

  console.log('\n=== MEDVERIFY SEED COMPLETE (FICTIONAL DEMO DATA) ===');
  console.log('Password for all demo accounts:', DEMO_PASSWORD);
  console.log('Genuine Unit UUID (At Pharmacy):', uGenuine.unit.uuid);
  console.log('Genuine Unit Scratch PIN:', uGenuine.scratchPin);
  console.log('Duplicate Unit UUID:', uDuplicate.unit.uuid);
  console.log('Already Sold Unit UUID:', uSold.unit.uuid);
  console.log('Recalled Unit UUID:', uRecalled.unit.uuid);
  console.log('Expired Unit UUID:', uExpired.unit.uuid);
  console.log('Open Prescription Number:', rxOpen.prescriptionNumber);
  console.log('Hospital Patient Pseudonymous ID:', pseudoId);

  await disconnectDatabase();
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
