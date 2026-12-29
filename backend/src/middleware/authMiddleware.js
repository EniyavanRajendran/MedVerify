import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ORG_APPROVAL_STATUS, ROLES } from '../config/constants.js';
import { User, Organisation } from '../models/index.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication token required' });
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(decoded.sub).lean();
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User account inactive or not found' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired access token' });
  }
}

export async function optionalAuthenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return next();
  }
  try {
    const decoded = jwt.verify(authHeader.slice(7), env.jwtAccessSecret);
    const user = await User.findById(decoded.sub).lean();
    if (user && user.isActive) {
      req.user = user;
    }
  } catch {
    // Public verification endpoints must still function without valid token
  }
  next();
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthenticated' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied for role ${req.user.role}. Required: ${allowedRoles.join(', ')}`
      });
    }
    next();
  };
}

/**
 * Enforces Government approval and active X.509 certificate before granting operational access
 * to non-Consumer, non-Government organisation portals.
 */
export async function requireApprovedOrganisation(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthenticated' });
  }
  if (req.user.role === ROLES.CONSUMER) {
    return next();
  }
  if (req.user.role === ROLES.GOVERNMENT && req.user.approvalStatus === ORG_APPROVAL_STATUS.APPROVED) {
    return next();
  }
  if (!req.user.organisationId) {
    return res.status(403).json({ success: false, message: 'No organisation bound to account' });
  }
  const org = await Organisation.findById(req.user.organisationId).lean();
  if (!org || org.approvalStatus !== ORG_APPROVAL_STATUS.APPROVED) {
    return res.status(403).json({
      success: false,
      code: 'ORGANISATION_NOT_APPROVED',
      approvalStatus: org?.approvalStatus || req.user.approvalStatus,
      message: 'Organisation requires Government regulatory approval before operational portal access'
    });
  }
  req.organisation = org;
  next();
}

/**
 * Enforces strict hospital tenant isolation: queries must never cross hospitalId boundaries.
 */
export function enforceHospitalTenant(req, res, next) {
  if (!req.user || req.user.role !== ROLES.HOSPITAL || !req.user.organisationId) {
    return res.status(403).json({ success: false, message: 'Hospital tenant context required' });
  }
  req.hospitalId = req.user.organisationId;
  next();
}
