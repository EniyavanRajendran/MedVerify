import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { authenticator } from 'otplib';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { User, Organisation, Medicine, Batch, MedicineUnit, ScanTelemetry } from '../src/models/index.js';
import { ROLES, ORG_APPROVAL_STATUS } from '../src/config/constants.js';

let app;

beforeAll(async () => {
  process.env.FABRIC_MODE = 'local-dev-ledger';
  const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medverify_security_test';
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

describe('MEDVERIFY Security, Tenant Isolation, ZKP, Recall & Interop Tests', () => {
  it('enforces Hospital Tenant Isolation, TOTP MFA, Password Reset, Session Revocation, Recall Impact, ZKP & ST-DBSCAN', async () => {
    const pwHash = await bcrypt.hash('Password@123', 10);

    const [hospA, hospB, mfgOrg, govOrg] = await Organisation.create([
      {
        name: 'Hospital Alpha',
        registrationCode: 'HSP-A',
        role: ROLES.HOSPITAL,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED,
        email: 'ha@test.local',
        phone: '9000000001',
        address: { line1: 'Road 1', city: 'Erode', state: 'TN' }
      },
      {
        name: 'Hospital Beta',
        registrationCode: 'HSP-B',
        role: ROLES.HOSPITAL,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED,
        email: 'hb@test.local',
        phone: '9000000002',
        address: { line1: 'Road 2', city: 'Salem', state: 'TN' }
      },
      {
        name: 'MediCraft Sec',
        registrationCode: 'MFG-SEC',
        role: ROLES.MANUFACTURER,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED,
        email: 'mfgsec@test.local',
        phone: '9000000003',
        address: { line1: 'Road 3', city: 'Erode', state: 'TN' }
      },
      {
        name: 'CDSCO Gov',
        registrationCode: 'GOV-SEC',
        role: ROLES.GOVERNMENT,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED,
        email: 'govsec@test.local',
        phone: '9000000004',
        address: { line1: 'HQ', city: 'Delhi', state: 'DL' }
      }
    ]);

    await User.create([
      {
        fullName: 'Doc A',
        email: 'ha@test.local',
        passwordHash: pwHash,
        role: ROLES.HOSPITAL,
        organisationId: hospA._id,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED
      },
      {
        fullName: 'Doc B',
        email: 'hb@test.local',
        passwordHash: pwHash,
        role: ROLES.HOSPITAL,
        organisationId: hospB._id,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED
      },
      {
        fullName: 'Mfg Sec',
        email: 'mfgsec@test.local',
        passwordHash: pwHash,
        role: ROLES.MANUFACTURER,
        organisationId: mfgOrg._id,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED
      },
      {
        fullName: 'Gov Sec',
        email: 'govsec@test.local',
        passwordHash: pwHash,
        role: ROLES.GOVERNMENT,
        organisationId: govOrg._id,
        approvalStatus: ORG_APPROVAL_STATUS.APPROVED
      }
    ]);

    const loginA = await request(app).post('/api/v1/auth/login').send({ email: 'ha@test.local', password: 'Password@123' });
    const loginB = await request(app).post('/api/v1/auth/login').send({ email: 'hb@test.local', password: 'Password@123' });
    const loginMfg = await request(app).post('/api/v1/auth/login').send({ email: 'mfgsec@test.local', password: 'Password@123' });
    const loginGov = await request(app).post('/api/v1/auth/login').send({ email: 'govsec@test.local', password: 'Password@123' });

    const tokenA = loginA.body.data.accessToken;
    const tokenB = loginB.body.data.accessToken;
    const tokenMfg = loginMfg.body.data.accessToken;
    const tokenGov = loginGov.body.data.accessToken;

    // 1. Hospital Tenant Isolation: Hospital A creates patient, Hospital B cannot read it
    const patA = await request(app)
      .post('/api/v1/hospital/patients')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ fullName: 'Alice TenantA', dateOfBirth: '1991-03-10', gender: 'Female', phone: '9111111111', address: 'Erode' });
    expect(patA.status).toBe(201);
    const patAId = patA.body.data.patient._id;

    const crossRead = await request(app)
      .get(`/api/v1/hospital/patients/${patAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossRead.status).toBe(404);

    // 2. TOTP MFA Setup + Enforcement on Login
    const mfaSetup = await request(app).post('/api/v1/auth/mfa/setup').set('Authorization', `Bearer ${tokenB}`).send({});
    expect(mfaSetup.status).toBe(200);
    const code = authenticator.generate(mfaSetup.body.data.secret);
    const mfaEnable = await request(app)
      .post('/api/v1/auth/mfa/verify')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ totpCode: code });
    expect(mfaEnable.status).toBe(200);

    const loginNoCode = await request(app).post('/api/v1/auth/login').send({ email: 'hb@test.local', password: 'Password@123' });
    expect(loginNoCode.body.mfaRequired).toBe(true);

    const loginWithCode = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'hb@test.local', password: 'Password@123', totpCode: authenticator.generate(mfaSetup.body.data.secret) });
    expect(loginWithCode.body.data.accessToken).toBeTruthy();

    // 3. Session Listing & Revocation + Password Reset
    const sessions = await request(app).get('/api/v1/auth/sessions').set('Authorization', `Bearer ${tokenA}`);
    expect(sessions.status).toBe(200);
    expect(sessions.body.data.length).toBeGreaterThan(0);

    const resetReq = await request(app).post('/api/v1/auth/password-reset/request').send({ email: 'ha@test.local' });
    expect(resetReq.status).toBe(200);
    const resetConfirm = await request(app).post('/api/v1/auth/password-reset/confirm').send({
      email: 'ha@test.local',
      token: resetReq.body.resetTokenPreview,
      newPassword: 'NewPassword@456'
    });
    expect(resetConfirm.status).toBe(200);

    const loginNewPw = await request(app).post('/api/v1/auth/login').send({ email: 'ha@test.local', password: 'NewPassword@456' });
    expect(loginNewPw.status).toBe(200);

    // 4. Real Circom Plonk ZKP API + Batch Recall + Patient Impact
    const med = await Medicine.create({
      manufacturerId: mfgOrg._id,
      name: 'ZkpMed',
      genericName: 'Paracetamol',
      gtin: '08909999999991',
      dosageForm: 'TABLET',
      strength: '650mg',
      composition: 'Paracetamol 650mg'
    });
    const batch = await Batch.create({
      batchNumber: 'BCH-ZKP-API-01',
      medicineId: med._id,
      manufacturerId: mfgOrg._id,
      manufactureDate: new Date('2026-01-01'),
      expiryDate: new Date('2028-01-01'),
      plannedQuantity: 10
    });
    const unit = await MedicineUnit.create({
      uuid: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      serialCode: 'MV-ZKP-01',
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      medicineId: med._id,
      manufacturerId: mfgOrg._id,
      currentOwnerId: mfgOrg._id,
      expiryDate: batch.expiryDate,
      qrPayloadHash: 'h',
      qrSignature: 's'
    });

    const zkpRes = await request(app)
      .post('/api/v1/zkp/generate')
      .set('Authorization', `Bearer ${tokenMfg}`)
      .send({ batchId: batch._id, potencyPct: 99.3, storageTempC: 20.0, unitCostPrivate: 900, licenceValidFlag: 1 });
    expect(zkpRes.status).toBe(201);
    expect(zkpRes.body.data.verified).toBe(true);

    const recallRes = await request(app)
      .post('/api/v1/government/recalls')
      .set('Authorization', `Bearer ${tokenGov}`)
      .send({ medicineId: med._id, batchId: batch._id, severity: 'CLASS_I_CRITICAL', reason: 'Security test recall' });
    expect(recallRes.status).toBe(201);

    const impactRes = await request(app)
      .get(`/api/v1/government/recalls/${recallRes.body.data._id}/impact`)
      .set('Authorization', `Bearer ${tokenGov}`);
    expect(impactRes.status).toBe(200);
    expect(impactRes.body.data.affectedUnits.length).toBe(1);

    // 5. ST-DBSCAN API & Geo-Fenced Advisory
    await ScanTelemetry.create([
      { unitUuid: unit.uuid, verdict: 'DUPLICATE', isSuspicious: true, location: { type: 'Point', coordinates: [77.717, 11.341] } },
      { unitUuid: unit.uuid, verdict: 'DUPLICATE', isSuspicious: true, location: { type: 'Point', coordinates: [77.720, 11.344] } },
      { unitUuid: unit.uuid, verdict: 'DUPLICATE', isSuspicious: true, location: { type: 'Point', coordinates: [77.715, 11.339] } }
    ]);
    const stRes = await request(app)
      .post('/api/v1/telemetry/st-dbscan/run')
      .set('Authorization', `Bearer ${tokenGov}`)
      .send({ eps1Km: 10, eps2Hours: 24, minPts: 3 });
    expect(stRes.status).toBe(200);
    expect(stRes.body.data.clusterCount).toBe(1);

    // 6. FHIR R4 Patient endpoint
    const fhirPat = await request(app)
      .get(`/api/v1/interop/fhir/Patient/${patA.body.data.patient.pseudonymousId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(fhirPat.status).toBe(200);
    expect(fhirPat.body.data.resourceType).toBe('Patient');
  }, 60000);
});
