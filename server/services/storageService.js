import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../uploads');

export async function uploadListingImage(file) {
  if (isCloudinaryConfigured) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'rentup/listings', resource_type: 'image' },
        (err, result) => {
          if (err) return reject(err);
          resolve(result.secure_url);
        }
      );
      stream.end(file.buffer);
    });
  }

  await fs.promises.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
  const fileName = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(LOCAL_UPLOADS_DIR, fileName);
  await fs.promises.writeFile(fullPath, file.buffer);
  return `/uploads/${fileName}`;
}
