import forge from 'node-forge';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { encryptSecret } from './cryptoService.js';

let cachedRootCa = null;

/**
 * Generates or returns the deterministic Regulatory Root CA (in-memory for dev/demo;
 * production deployments mount CA cert & key via secrets/HSM).
 */
export function getRegulatoryRootCA() {
  if (cachedRootCa) return cachedRootCa;

  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date(Date.now() - 60_000);
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 5);

  const attrs = [
    { name: 'commonName', value: env.caOrgName },
    { name: 'countryName', value: env.caCountry },
    { name: 'stateOrProvinceName', value: env.caState },
    { name: 'localityName', value: env.caLocality },
    { name: 'organizationName', value: 'MEDVERIFY Government Regulatory CA' }
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.setExtensions([
    { name: 'basicConstraints', cA: true },
    { name: 'keyUsage', keyCertSign: true, cRLSign: true, digitalSignature: true }
  ]);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  cachedRootCa = {
    cert,
    privateKey: keys.privateKey,
    certPem: forge.pki.certificateToPem(cert)
  };
  return cachedRootCa;
}

/**
 * Issues an X.509 v3 certificate signed by the Regulatory Root CA for an approved organisation.
 */
export function issueOrganisationCertificate({ commonName, role, organisationName, mspId = 'Org1MSP', validDays = 365 }) {
  const ca = getRegulatoryRootCA();
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();

  const serialHex = crypto.randomBytes(12).toString('hex');
  cert.publicKey = keys.publicKey;
  cert.serialNumber = serialHex;
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setDate(cert.validity.notBefore.getDate() + validDays);

  cert.setSubject([
    { name: 'commonName', value: commonName },
    { name: 'organizationName', value: organisationName },
    { name: 'organizationalUnitName', value: `${role}:${mspId}` },
    { name: 'countryName', value: env.caCountry }
  ]);
  cert.setIssuer(ca.cert.subject.attributes);
  cert.setExtensions([
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, nonRepudiation: true, keyEncipherment: true },
    { name: 'extKeyUsage', clientAuth: true }
  ]);
  cert.sign(ca.privateKey, forge.md.sha256.create());

  const certificatePem = forge.pki.certificateToPem(cert);
  const publicKeyPem = forge.pki.publicKeyToPem(keys.publicKey);
  const privateKeyPem = forge.pki.privateKeyToPem(keys.privateKey);
  const derBytes = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  const fingerprintSha256 = crypto
    .createHash('sha256')
    .update(Buffer.from(derBytes, 'binary'))
    .digest('hex');

  return {
    serialNumber: serialHex,
    commonName,
    role,
    mspId,
    fingerprintSha256,
    certificatePem,
    publicKeyPem,
    encryptedPrivateKeyPem: encryptSecret(privateKeyPem),
    issuedBy: env.caOrgName,
    validFrom: cert.validity.notBefore,
    validTo: cert.validity.notAfter,
    fabricIdentityLabel: `${role.toLowerCase()}-${serialHex.slice(0, 8)}`
  };
}

export function verifyX509CertificatePem(certificatePem) {
  try {
    const ca = getRegulatoryRootCA();
    const cert = forge.pki.certificateFromPem(certificatePem);
    const now = new Date();
    const withinValidity = now >= cert.validity.notBefore && now <= cert.validity.notAfter;
    const verifiedByCa = ca.cert.verify(cert);
    return { valid: withinValidity && verifiedByCa, withinValidity, verifiedByCa, serialNumber: cert.serialNumber };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}
