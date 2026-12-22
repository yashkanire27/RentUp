import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import {
  BadRequestException,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';

export type MediaBucket = 'public' | 'private';

export interface StoredMediaResult {
  storageKey: string;
  bucket: MediaBucket;
  url: string | null;
  mimeType: string;
  sizeBytes: number;
}

const ALLOWED_PUBLIC_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_PRIVATE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateUploadMetadata(
  bucket: MediaBucket,
  mimeType: string,
  sizeBytes: number
): void {
  const allowlist = bucket === 'public' ? ALLOWED_PUBLIC_MIME_TYPES : ALLOWED_PRIVATE_MIME_TYPES;
  if (!allowlist.has(mimeType)) {
    throw new BadRequestException({
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: `File type "${mimeType}" is not permitted for ${bucket} uploads.`,
    });
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    throw new BadRequestException({
      code: 'INVALID_FILE_SIZE',
      message: 'Uploaded file must be between 1 byte and 5 MB.',
    });
  }
}

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    case 'application/pdf':
      return '.pdf';
    default:
      return '.bin';
  }
}

/**
 * StorageProvider abstraction.
 * Uses local filesystem in development when S3 credentials are absent.
 * Swap with AWS S3 / Cloudflare R2 / MinIO signed-URL implementation for staging/production.
 */
@Injectable()
export class StorageService {
  private readonly baseDir = path.resolve(process.env.LOCAL_UPLOAD_DIR || './uploads');

  async saveFile(params: {
    bucket: MediaBucket;
    folder: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<StoredMediaResult> {
    validateUploadMetadata(params.bucket, params.mimeType, params.buffer.length);

    const safeFolder = params.folder.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${randomUUID()}${extensionForMime(params.mimeType)}`;
    const storageKey = `${params.bucket}/${safeFolder}/${fileName}`;
    const diskPath = path.join(this.baseDir, params.bucket, safeFolder, fileName);

    await fs.promises.mkdir(path.dirname(diskPath), { recursive: true });
    await fs.promises.writeFile(diskPath, params.buffer);

    return {
      storageKey,
      bucket: params.bucket,
      url:
        params.bucket === 'public'
          ? `/uploads/${params.bucket}/${safeFolder}/${fileName}`
          : null, // Private media must never expose a public URL
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
    };
  }

  getPrivateSignedUrlStub(storageKey: string): { key: string; expiresInSeconds: number; note: string } {
    if (!storageKey.startsWith('private/')) {
      throw new BadRequestException({
        code: 'INVALID_PRIVATE_KEY',
        message: 'Requested key is not in the private bucket.',
      });
    }
    return {
      key: storageKey,
      expiresInSeconds: Number(process.env.SIGNED_URL_TTL_SECONDS || 300),
      note: 'Dev local adapter — S3 presigned URL activates when S3_* env vars are configured.',
    };
  }
}

@Controller('media')
export class MediaController {
  constructor(private readonly storage: StorageService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_BYTES },
    })
  )
  async upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: { mimetype: string; buffer: Buffer } | undefined,
    @Body('bucket') bucketRaw?: string,
    @Body('folder') folderRaw?: string
  ) {
    if (!file) {
      throw new BadRequestException({ code: 'FILE_REQUIRED', message: 'A file is required.' });
    }
    const bucket: MediaBucket = bucketRaw === 'private' ? 'private' : 'public';
    const folder = folderRaw || (bucket === 'private' ? `user-${user.id}` : 'listings');
    const saved = await this.storage.saveFile({
      bucket,
      folder,
      mimeType: file.mimetype,
      buffer: file.buffer,
    });
    return { media: saved };
  }

  @Get('signed-url/*')
  getSignedUrl(@Param('0') key: string) {
    return this.storage.getPrivateSignedUrlStub(key);
  }
}

@Module({
  controllers: [MediaController],
  providers: [StorageService],
  exports: [StorageService],
})
export class MediaModule {}
