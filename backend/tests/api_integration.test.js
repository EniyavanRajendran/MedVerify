import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { User, Organisation, Inventory } from '../src/models/index.js';
import { ROLES, ORG_APPROVAL_STATUS } from '../src/config/constants.js';

let app;

beforeAll(async () => {
  process.env.FABRIC_MODE = 'local-dev-ledger';
  const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medverify_integration_test';
  await connectDatabase(uri);
  await mongoose.connection.dropDatabase();
  app = createApp();
}, 30000);

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await disconnectDatabase();
});

describe('MEDVERIFY End-to-End API Integration Workflow', () => {
  it('enforces Gov approval, Manufacturer->Distributor->Pharmacy/Hospital lifecycle, Administration Inventory Rule & Public Verify', async () => {
    const pwHash = await bcrypt.hash('Password@123', 10);

    // Bootstrap Government regulator
    const govOrg = await Organisation.create({
      name: 'CDSCO Authority',
      registrationCode: 'GOV-01',
      role: ROLES.GOVERNMENT,
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED,
      email: 'gov@test.local',
      phone: '9999999999',
      address: { line1: 'HQ', city: 'Delhi', state: 'DL' }
    });
    await User.create({
      fullName: 'Regulator',
      email: 'gov@test.local',
      passwordHash: pwHash,
      role: ROLES.GOVERNMENT,
      organisationId: govOrg._id,
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED
    });

    const govLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'gov@test.local', password: 'Password@123' });
    const govToken = govLogin.body.data.accessToken;

    // Register 4 organisations (pending)
    async function registerAndApproveOrg(role, email, orgName, code) {
      const reg = await request(app)
        .post('/api/v1/auth/register/organisation')
        .send({
          fullName: `${role} Admin`,
          email,
          password: 'Password@123',
          phone: '9876543210',
          role,
          organisationName: orgName,
          registrationCode: code,
          address: { line1: 'Street 1', city: 'Erode', state: 'TN' }
        });
      expect(reg.status).toBe(201);

      const login = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' });
      const pendingToken = login.body.data.accessToken;

      // Unapproved org must be blocked from operational portal
      const denied = await request(app)
        .get(`/api/v1/${role.toLowerCase()}/dashboard`)
        .set('Authorization', `Bearer ${pendingToken}`);
      expect(denied.status).toBe(403);

      // Government approves & issues X.509 cert
      const approve = await request(app)
        .post(`/api/v1/government/registrations/${reg.body.data.registrationRequest._id}/approve`)
        .set('Authorization', `Bearer ${govToken}`)
        .send({ notes: 'Verified' });
      expect(approve.status).toBe(200);
      expect(approve.body.data.certificate.serialNumber).toBeTruthy();

      const login2 = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password@123' });
      return { token: login2.body.data.accessToken, orgId: reg.body.data.organisation._id };
    }

    const mfg = await registerAndApproveOrg('MANUFACTURER', 'mfg@test.local', 'MediCraft', 'MFG-1');
    const dst = await registerAndApproveOrg('DISTRIBUTOR', 'dst@test.local', 'SwiftMed', 'DST-1');
    const phm = await registerAndApproveOrg('PHARMACY', 'phm@test.local', 'HealthFirst', 'PHM-1');
    const hsp = await registerAndApproveOrg('HOSPITAL', 'hsp@test.local', 'CityCare', 'HSP-1');

    // Manufacturer creates medicine, batch & 3 units
    const medRes = await request(app)
      .post('/api/v1/manufacturer/medicines')
      .set('Authorization', `Bearer ${mfg.token}`)
      .send({
        name: 'MediMox',
        genericName: 'Amoxicillin',
        gtin: '08900000000011',
        dosageForm: 'CAPSULE',
        strength: '500mg',
        composition: 'Amoxicillin 500mg',
        requiresPrescription: false
      });
    expect(medRes.status).toBe(201);

    const batchRes = await request(app)
      .post('/api/v1/manufacturer/batches')
      .set('Authorization', `Bearer ${mfg.token}`)
      .send({
        batchNumber: 'BCH-IT-01',
        medicineId: medRes.body.data._id,
        manufactureDate: '2026-01-01',
        expiryDate: '2028-01-01',
        plannedQuantity: 10
      });
    expect(batchRes.status).toBe(201);

    const unitRes = await request(app)
      .post('/api/v1/manufacturer/units')
      .set('Authorization', `Bearer ${mfg.token}`)
      .send({ batchId: batchRes.body.data._id, count: 3 });
    expect(unitRes.status).toBe(201);
    const units = unitRes.body.data;
    const unit1Uuid = units[0].unit.uuid;
    const unit1Pin = units[0].scratchPinPreview;

    // Public QR verify (unauthenticated) -> GENUINE
    const pubVer = await request(app).post('/api/v1/public/verify').send({ unitUuid: unit1Uuid });
    expect(pubVer.status).toBe(200);
    expect(pubVer.body.data.verdict).toBe('GENUINE');

    // Hash-chain PIN one-time consumption + replay rejection
    const pinOk = await request(app)
      .post('/api/v1/public/pin/verify')
      .send({ unitUuid: unit1Uuid, scratchPin: unit1Pin });
    expect(pinOk.status).toBe(200);
    const pinReplay = await request(app)
      .post('/api/v1/public/pin/verify')
      .send({ unitUuid: unit1Uuid, scratchPin: unit1Pin });
    expect(pinReplay.status).toBe(409);

    // Manufacturer ships 2 units to Distributor
    const shipRes = await request(app)
      .post('/api/v1/manufacturer/shipments')
      .set('Authorization', `Bearer ${mfg.token}`)
      .send({
        receiverOrganisationId: dst.orgId,
        batchId: batchRes.body.data._id,
        unitIds: [units[0].unit._id, units[1].unit._id]
      });
    expect(shipRes.status).toBe(201);

    // Distributor verifies & receives
    await request(app)
      .post(`/api/v1/distributor/shipments/${shipRes.body.data.shipment._id}/verify`)
      .set('Authorization', `Bearer ${dst.token}`)
      .send({});
    const recvDist = await request(app)
      .post(`/api/v1/distributor/shipments/${shipRes.body.data.shipment._id}/receive`)
      .set('Authorization', `Bearer ${dst.token}`)
      .send({});
    expect(recvDist.status).toBe(200);

    // Distributor transfers 1 unit to Pharmacy and 1 unit to Hospital
    const trPhm = await request(app)
      .post('/api/v1/distributor/transfers')
      .set('Authorization', `Bearer ${dst.token}`)
      .send({ receiverOrganisationId: phm.orgId, batchId: batchRes.body.data._id, quantity: 1 });
    expect(trPhm.status).toBe(201);
    await request(app)
      .post(`/api/v1/pharmacy/shipments/${trPhm.body.data.shipment._id}/receive`)
      .set('Authorization', `Bearer ${phm.token}`)
      .send({});

    const trHsp = await request(app)
      .post('/api/v1/distributor/transfers')
      .set('Authorization', `Bearer ${dst.token}`)
      .send({ receiverOrganisationId: hsp.orgId, batchId: batchRes.body.data._id, quantity: 1 });
    expect(trHsp.status).toBe(201);
    await request(app)
      .post(`/api/v1/hospital/shipments/${trHsp.body.data.shipment._id}/receive`)
      .set('Authorization', `Bearer ${hsp.token}`)
      .send({});

    // Pharmacy dispenses unit -> marks SOLD -> blocks reuse
    const phmInv = await request(app)
      .get('/api/v1/pharmacy/inventory')
      .set('Authorization', `Bearer ${phm.token}`);
    const phmUnitUuid = phmInv.body.data[0].availableUnitIds[0].uuid;

    const dispOk = await request(app)
      .post('/api/v1/pharmacy/dispense')
      .set('Authorization', `Bearer ${phm.token}`)
      .send({ unitUuid: phmUnitUuid });
    expect(dispOk.status).toBe(201);

    const dispReuse = await request(app)
      .post('/api/v1/pharmacy/dispense')
      .set('Authorization', `Bearer ${phm.token}`)
      .send({ unitUuid: phmUnitUuid });
    expect(dispReuse.status).toBe(409);

    // Hospital Patient + Encrypted EHR + Administration Inventory Rule
    const patRes = await request(app)
      .post('/api/v1/hospital/patients')
      .set('Authorization', `Bearer ${hsp.token}`)
      .send({
        fullName: 'Test Patient',
        dateOfBirth: '1990-01-01',
        gender: 'Female',
        phone: '9876500001',
        address: 'Erode'
      });
    expect(patRes.status).toBe(201);
    const patientId = patRes.body.data.patient._id;
    const pseudoId = patRes.body.data.patient.pseudonymousId;

    const invBeforeRx = await Inventory.findOne({ organisationId: hsp.orgId }).lean();
    expect(invBeforeRx.quantityOnHand).toBe(1);

    const rxRes = await request(app)
      .post('/api/v1/hospital/prescriptions')
      .set('Authorization', `Bearer ${hsp.token}`)
      .send({
        patientId,
        medicineId: medRes.body.data._id,
        dosageInstruction: '500mg once',
        quantityPrescribed: 1
      });
    expect(rxRes.status).toBe(201);

    // Prescription creation MUST NOT reduce inventory
    const invAfterRx = await Inventory.findOne({ organisationId: hsp.orgId }).lean();
    expect(invAfterRx.quantityOnHand).toBe(1);

    // Administration MUST reduce inventory
    const admRes = await request(app)
      .post(`/api/v1/hospital/prescriptions/${rxRes.body.data._id}/administer`)
      .set('Authorization', `Bearer ${hsp.token}`)
      .send({ route: 'ORAL' });
    expect(admRes.status).toBe(201);

    const invAfterAdm = await Inventory.findOne({ organisationId: hsp.orgId }).lean();
    expect(invAfterAdm.quantityOnHand).toBe(0);
    expect(invAfterAdm.administeredQuantity).toBe(1);

    // Government EHR Audit: denied without consent/statutory basis, allowed with statutory basis
    const ehrDenied = await request(app)
      .post('/api/v1/government/ehr-audit/inspect')
      .set('Authorization', `Bearer ${govToken}`)
      .send({ pseudonymousId: pseudoId, purpose: 'Curiosity', lawfulBasis: 'NONE' });
    expect(ehrDenied.status).toBe(403);

    const ehrAllowed = await request(app)
      .post('/api/v1/government/ehr-audit/inspect')
      .set('Authorization', `Bearer ${govToken}`)
      .send({
        pseudonymousId: pseudoId,
        purpose: 'Recall investigation',
        lawfulBasis: 'STATUTORY_RECALL_SAFETY_INVESTIGATION'
      });
    expect(ehrAllowed.status).toBe(200);
  }, 60000);
});
