import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/**
 * Normalises an uploaded photo: applies phone camera rotation, fits it in
 * 1600px, converts to WebP and drops metadata (including GPS location).
 */
export async function processPhoto(
  input: Buffer,
): Promise<{ data: Uint8Array<ArrayBuffer>; contentType: string }> {
  try {
    const data = await sharp(input, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
    return { data: new Uint8Array(data), contentType: 'image/webp' };
  } catch {
    throw new BadRequestException(
      "That file couldn't be read as a photo. Use a JPEG, PNG, WebP or HEIC image.",
    );
  }
}
