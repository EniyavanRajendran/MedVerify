import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { env } from '../config/env.js';

const uploadBase = path.resolve(process.cwd(), 'uploads');
for (const sub of ['licences', 'ai-scans']) {
  const dir = path.join(uploadBase, sub);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const allowedMimes = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp'
]);

function createUploader(subDir) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(uploadBase, subDir)),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    }
  });

  return multer({
    storage,
    limits: { fileSize: env.maxUploadSizeMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        return cb(new Error('Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP'));
      }
      cb(null, true);
    }
  });
}

export const licenceUpload = createUploader('licences');
export const aiScanUpload = createUploader('ai-scans');
