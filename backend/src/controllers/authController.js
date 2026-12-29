import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import fs from 'fs';
import { env } from '../config/env.js';
import { ORG_APPROVAL_STATUS, NOTIFICATION_EVENTS, ROLES } from '../config/constants.js';
import { User, Organisation, RegistrationRequest, Certificate } from '../models/index.js';
import { encryptSecret, decryptSecret, sha256Hex } from '../services/cryptoService.js';
import { recordAuditLog } from '../services/auditService.js';
import { dispatchNotification } from '../services/notificationService.js';

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      organisationId: user.organisationId ? String(user.organisationId) : null,
      approvalStatus: user.approvalStatus
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(user) {
  const jti = crypto.randomBytes(16).toString('hex');
  const token = jwt.sign({ sub: String(user._id), jti }, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn
  });
  return { token, tokenHash: sha256Hex(token) };
}

export async function registerConsumer(req, res, next) {
  try {
    const { fullName, email, password, phone } = req.validated;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
      role: ROLES.CONSUMER,
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED,
      phone
    });

    await recordAuditLog({
      actorUserId: user._id,
      actorRole: ROLES.CONSUMER,
      action: 'CONSUMER_REGISTERED',
      resourceType: 'User',
      resourceId: user._id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    const accessToken = signAccessToken(user);
    const { token: refreshToken, tokenHash } = signRefreshToken(user);
    await User.updateOne(
      { _id: user._id },
      {
        $push: {
          refreshTokens: {
            tokenHash,
            expiresAt: new Date(Date.now() + 7 * 86400_000),
            ipAddress: req.ip,
            userAgent: req.get('user-agent')
          }
        }
      }
    );

    res.status(201).json({
      success: true,
      message: 'Consumer account created',
      data: {
        user: {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          approvalStatus: user.approvalStatus
        },
        accessToken,
        refreshToken
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function registerOrganisation(req, res, next) {
  try {
    const payload = req.body;
    const {
      fullName,
      email,
      password,
      phone,
      role,
      organisationName,
      registrationCode,
      licenceNumber,
      docType = 'DRUG_MANUFACTURING_LICENCE'
    } = payload;

    const address =
      typeof payload.address === 'string' ? JSON.parse(payload.address) : payload.address;
    const coordinates =
      typeof payload.coordinates === 'string'
        ? JSON.parse(payload.coordinates)
        : payload.coordinates || [77.7172, 11.341];

    if (!fullName || !email || !password || !role || !organisationName || !registrationCode || !address) {
      return res.status(400).json({ success: false, message: 'Missing required organisation fields' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const licenceDocs = [];
    if (req.file) {
      const buf = fs.readFileSync(req.file.path);
      licenceDocs.push({
        docType,
        licenceNumber: licenceNumber || `LIC-${Date.now()}`,
        fileName: req.file.originalname,
        filePath: req.file.path,
        mimeType: req.file.mimetype,
        sha256Hash: crypto.createHash('sha256').update(buf).digest('hex'),
        issuedDate: new Date(),
        expiryDate: new Date(Date.now() + 365 * 86400_000)
      });
    }

    const org = await Organisation.create({
      name: organisationName,
      registrationCode,
      role,
      approvalStatus: ORG_APPROVAL_STATUS.PENDING,
      email: email.toLowerCase(),
      phone: phone || '0000000000',
      address,
      location: { type: 'Point', coordinates },
      licenceDocuments: licenceDocs
    });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
      role,
      organisationId: org._id,
      approvalStatus: ORG_APPROVAL_STATUS.PENDING,
      phone
    });

    const regReq = await RegistrationRequest.create({
      organisationId: org._id,
      applicantUserId: user._id,
      requestedRole: role,
      status: ORG_APPROVAL_STATUS.PENDING,
      submittedDocuments: licenceDocs.map((d) => ({
        docType: d.docType,
        licenceNumber: d.licenceNumber,
        fileName: d.fileName,
        sha256Hash: d.sha256Hash
      }))
    });

    await dispatchNotification({
      recipientRole: ROLES.GOVERNMENT,
      eventType: NOTIFICATION_EVENTS.REGISTRATION,
      severity: 'INFO',
      title: `New ${role} Registration Pending`,
      message: `${organisationName} (${registrationCode}) submitted registration awaiting approval.`,
      metadata: { registrationRequestId: regReq._id, organisationId: org._id }
    });

    await recordAuditLog({
      actorUserId: user._id,
      actorRole: role,
      actorOrganisationId: org._id,
      action: 'ORGANISATION_REGISTRATION_SUBMITTED',
      resourceType: 'RegistrationRequest',
      resourceId: regReq._id,
      ipAddress: req.ip
    });

    res.status(201).json({
      success: true,
      message: 'Organisation registration submitted and pending Government approval',
      data: {
        organisation: org,
        registrationRequest: regReq,
        user: {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          approvalStatus: user.approvalStatus
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, totpCode, expectedRole } = req.validated;
    const user = await User.findOne({ email: email.toLowerCase() }).select(
      '+passwordHash +mfaSecretEncrypted +refreshTokens'
    );
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({
        success: false,
        message: `Account belongs to ${user.role} portal, not ${expectedRole}`
      });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      await recordAuditLog({
        actorUserId: user._id,
        actorRole: user.role,
        action: 'LOGIN_FAILED',
        resourceType: 'User',
        resourceId: user._id,
        outcome: 'FAILURE',
        ipAddress: req.ip
      });
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (user.mfaEnabled) {
      if (!totpCode) {
        return res.status(200).json({
          success: true,
          mfaRequired: true,
          message: 'TOTP MFA code required'
        });
      }
      const secret = decryptSecret(user.mfaSecretEncrypted);
      const validTotp = authenticator.verify({ token: totpCode, secret });
      if (!validTotp) {
        return res.status(401).json({ success: false, message: 'Invalid TOTP MFA code' });
      }
    }

    let organisation = null;
    if (user.organisationId) {
      organisation = await Organisation.findById(user.organisationId).lean();
    }

    const accessToken = signAccessToken(user);
    const { token: refreshToken, tokenHash } = signRefreshToken(user);

    await User.updateOne(
      { _id: user._id },
      {
        lastLoginAt: new Date(),
        $push: {
          refreshTokens: {
            $each: [
              {
                tokenHash,
                expiresAt: new Date(Date.now() + 7 * 86400_000),
                ipAddress: req.ip,
                userAgent: req.get('user-agent')
              }
            ],
            $slice: -10
          }
        }
      }
    );

    await recordAuditLog({
      actorUserId: user._id,
      actorRole: user.role,
      actorOrganisationId: user.organisationId,
      action: 'USER_LOGGED_IN',
      resourceType: 'User',
      resourceId: user._id,
      ipAddress: req.ip
    });

    res.json({
      success: true,
      mfaRequired: false,
      data: {
        user: {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          approvalStatus: organisation?.approvalStatus || user.approvalStatus,
          mfaEnabled: user.mfaEnabled,
          organisationId: user.organisationId,
          organisationName: organisation?.name || null
        },
        organisation,
        accessToken,
        refreshToken
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function refreshSession(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'refreshToken is required' });
    }
    const decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
    const tokenHash = sha256Hex(refreshToken);

    const user = await User.findById(decoded.sub).select('+refreshTokens');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }

    const stored = user.refreshTokens.find((t) => t.tokenHash === tokenHash && !t.revokedAt);
    if (!stored || stored.expiresAt < new Date()) {
      return res.status(401).json({ success: false, message: 'Refresh token expired or revoked' });
    }

    stored.revokedAt = new Date();
    const newAccessToken = signAccessToken(user);
    const { token: newRefreshToken, tokenHash: newHash } = signRefreshToken(user);
    user.refreshTokens.push({
      tokenHash: newHash,
      expiresAt: new Date(Date.now() + 7 * 86400_000),
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });
    await user.save();

    res.json({
      success: true,
      data: { accessToken: newAccessToken, refreshToken: newRefreshToken }
    });
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
}

export async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body || {};
    if (refreshToken && req.user) {
      const tokenHash = sha256Hex(refreshToken);
      await User.updateOne(
        { _id: req.user._id, 'refreshTokens.tokenHash': tokenHash },
        { $set: { 'refreshTokens.$.revokedAt': new Date() } }
      );
    }
    res.json({ success: true, message: 'Logged out' });
  } catch (err) {
    next(err);
  }
}

export async function setupMfa(req, res, next) {
  try {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(req.user.email, 'MEDVERIFY', secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

    await User.updateOne(
      { _id: req.user._id },
      { mfaSecretEncrypted: encryptSecret(secret) }
    );

    res.json({
      success: true,
      data: { secret, otpauthUrl, qrDataUrl }
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyAndEnableMfa(req, res, next) {
  try {
    const { totpCode } = req.body;
    const user = await User.findById(req.user._id).select('+mfaSecretEncrypted');
    if (!user?.mfaSecretEncrypted) {
      return res.status(400).json({ success: false, message: 'Initiate MFA setup first' });
    }
    const secret = decryptSecret(user.mfaSecretEncrypted);
    if (!authenticator.verify({ token: String(totpCode || ''), secret })) {
      return res.status(400).json({ success: false, message: 'Invalid TOTP verification code' });
    }
    user.mfaEnabled = true;
    await user.save();
    res.json({ success: true, message: 'TOTP MFA enabled successfully' });
  } catch (err) {
    next(err);
  }
}

export async function getCurrentProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).lean();
    const organisation = user.organisationId
      ? await Organisation.findById(user.organisationId).lean()
      : null;
    const certificate = organisation?.activeCertificateId
      ? await Certificate.findById(organisation.activeCertificateId).lean()
      : null;
    const registrationRequest = user.organisationId
      ? await RegistrationRequest.findOne({ organisationId: user.organisationId })
          .sort({ createdAt: -1 })
          .lean()
      : null;

    res.json({
      success: true,
      data: { user, organisation, certificate, registrationRequest }
    });
  } catch (err) {
    next(err);
  }
}

export async function saveWebPushSubscription(req, res, next) {
  try {
    await User.updateOne({ _id: req.user._id }, { webPushSubscription: req.body.subscription });
    res.json({ success: true, message: 'Web Push subscription saved' });
  } catch (err) {
    next(err);
  }
}

export async function listActiveSessions(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+refreshTokens').lean();
    const now = new Date();
    const sessions = (user?.refreshTokens || [])
      .map((t, index) => ({
        index,
        userAgent: t.userAgent || 'Unknown Client',
        ipAddress: t.ipAddress || 'Unknown IP',
        expiresAt: t.expiresAt,
        revokedAt: t.revokedAt || null,
        active: !t.revokedAt && new Date(t.expiresAt) > now
      }))
      .filter((s) => s.active);
    res.json({ success: true, data: sessions });
  } catch (err) {
    next(err);
  }
}

export async function revokeSession(req, res, next) {
  try {
    const idx = Number(req.params.index);
    const user = await User.findById(req.user._id).select('+refreshTokens');
    if (!user || Number.isNaN(idx) || idx < 0 || idx >= user.refreshTokens.length) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }
    user.refreshTokens[idx].revokedAt = new Date();
    await user.save();
    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      action: 'SESSION_REVOKED',
      resourceType: 'User',
      resourceId: req.user._id
    });
    res.json({ success: true, message: 'Session revoked' });
  } catch (err) {
    next(err);
  }
}

export async function requestPasswordReset(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }
    const user = await User.findOne({ email: String(email).toLowerCase() });
    if (!user) {
      return res.json({
        success: true,
        message: 'If the account exists, a password reset token has been generated.'
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    user.passwordResetTokenHash = sha256Hex(rawToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60_000);
    await user.save();

    await dispatchNotification({
      recipientUserId: user._id,
      recipientRole: user.role,
      eventType: 'PASSWORD_RESET',
      severity: 'WARNING',
      title: 'Password Reset Requested',
      message: 'A password reset token was generated for your MEDVERIFY account.',
      emailTo: user.email
    });

    await recordAuditLog({
      actorUserId: user._id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_REQUESTED',
      resourceType: 'User',
      resourceId: user._id,
      ipAddress: req.ip
    });

    // In development/test mode return token preview; in production deliver only out-of-band via SMTP
    res.json({
      success: true,
      message: 'Password reset token generated (valid 30 minutes).',
      ...(env.nodeEnv !== 'production' ? { resetTokenPreview: rawToken } : {})
    });
  } catch (err) {
    next(err);
  }
}

export async function confirmPasswordReset(req, res, next) {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'email, token, and newPassword (min 8 chars) are required'
      });
    }

    const tokenHash = sha256Hex(String(token).trim());
    const user = await User.findOne({
      email: String(email).toLowerCase(),
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() }
    }).select('+passwordHash +refreshTokens +passwordResetTokenHash +passwordResetExpiresAt');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    // Revoke all existing refresh tokens on password reset
    user.refreshTokens = user.refreshTokens.map((t) => ({ ...t.toObject(), revokedAt: new Date() }));
    await user.save();

    await recordAuditLog({
      actorUserId: user._id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'User',
      resourceId: user._id,
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'Password updated and previous sessions revoked' });
  } catch (err) {
    next(err);
  }
}
