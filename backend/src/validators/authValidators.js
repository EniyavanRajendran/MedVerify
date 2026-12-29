import { z } from 'zod';
import { ROLES, ORG_ROLES } from '../config/constants.js';

export const registerConsumerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  phone: z.string().min(7).max(20).optional()
});

export const registerOrganisationSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  phone: z.string().min(7).max(20),
  role: z.enum(ORG_ROLES),
  organisationName: z.string().min(2).max(150),
  registrationCode: z.string().min(3).max(64),
  address: z.object({
    line1: z.string().min(3),
    city: z.string().min(2),
    state: z.string().min(2),
    country: z.string().default('India'),
    postalCode: z.string().optional()
  }),
  coordinates: z.tuple([z.number(), z.number()]).optional()
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpCode: z.string().optional(),
  expectedRole: z.enum(Object.values(ROLES)).optional()
});

export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
    });
  }
  req.validated = result.data;
  next();
};
