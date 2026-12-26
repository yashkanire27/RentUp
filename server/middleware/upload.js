import multer from 'multer';
import { ApiError } from '../utils/apiError.js';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const uploadImagesMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new ApiError(400, 'UNSUPPORTED_FILE', 'Only JPEG, PNG, and WEBP images are allowed.'));
    }
    return cb(null, true);
  },
});
