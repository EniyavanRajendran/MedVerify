import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootEnvPath = path.resolve(__dirname, '../../../.env');

dotenv.config({ path: rootEnvPath });
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  appName: process.env.APP_NAME || 'MEDVERIFY',
  port: Number(process.env.PORT || 5000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:5000/api/v1',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medverify',

  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'dev_only_jwt_access_secret_replace_in_production_64chars_min',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'dev_only_jwt_refresh_secret_replace_in_production_64chars_min',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  ehrMasterKeyHex:
    process.env.EHR_MASTER_KEY_HEX ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  mfaEncryptionKeyHex:
    process.env.MFA_ENCRYPTION_KEY_HEX ||
    'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',

  caOrgName: process.env.CA_ORG_NAME || 'MEDVERIFY Regulatory Root CA',
  caCountry: process.env.CA_COUNTRY || 'IN',
  caState: process.env.CA_STATE || 'Tamil Nadu',
  caLocality: process.env.CA_LOCALITY || 'Erode',

  fabricMode: process.env.FABRIC_MODE || 'gateway',
  fabricChannelName: process.env.FABRIC_CHANNEL_NAME || 'medverify-channel',
  fabricDrugChaincode: process.env.FABRIC_DRUG_CHAINCODE || 'drugContract',
  fabricPatientChaincode: process.env.FABRIC_PATIENT_CHAINCODE || 'patientRecordContract',
  fabricMspId: process.env.FABRIC_MSP_ID || 'Org1MSP',
  fabricPeerEndpoint: process.env.FABRIC_PEER_ENDPOINT || 'localhost:7051',
  fabricPeerHostAlias: process.env.FABRIC_PEER_HOST_ALIAS || 'peer0.org1.example.com',
  fabricTlsCertPath: process.env.FABRIC_TLS_CERT_PATH || '',
  fabricCertPath: process.env.FABRIC_CERT_PATH || '',
  fabricKeyDir: process.env.FABRIC_KEY_DIR || '',

  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  aiAnomalyThreshold: Number(process.env.AI_ANOMALY_THRESHOLD || 0.55),

  zkpProtocol: process.env.ZKP_PROTOCOL || 'plonk',
  zkpArtifactsDir: path.resolve(__dirname, '../../../zkp/build'),
  zkpKeysDir: path.resolve(__dirname, '../../../zkp/keys'),

  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFrom: process.env.EMAIL_FROM || 'noreply@medverify.local',

  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:security@medverify.local',

  twilioEnabled: process.env.TWILIO_ENABLED === 'true',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '',

  telegramEnabled: process.env.TELEGRAM_ENABLED === 'true',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',

  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 900000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 500),
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB || 10)
};
