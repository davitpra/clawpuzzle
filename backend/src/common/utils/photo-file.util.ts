import { BadRequestException, Logger } from '@nestjs/common';
import sharp from 'sharp';

const logger = new Logger('PhotoFile');

export const INVALID_PHOTO_MESSAGE =
  'Ese archivo no es una foto válida. Usa JPG, PNG o WebP.';

const MIME_BY_FORMAT: Record<string, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * Identifica una foto por su contenido y devuelve su tipo real. El `mimetype`
 * de multer lo declara el navegador (según la extensión), así que no sirve para
 * validar: un SVG o un HEIC renombrado lo pasarían.
 *
 * Solo lee la cabecera; no garantiza que el resto del archivo esté íntegro.
 */
export async function detectPhotoMime(
  buffer: Buffer,
  declaredType: string,
): Promise<string> {
  let format: string | undefined;
  try {
    format = (await sharp(buffer).metadata()).format;
  } catch {
    // sharp no reconoce el archivo (o está vacío): se rechaza abajo.
  }

  const mime = format ? MIME_BY_FORMAT[format] : undefined;
  if (!mime) {
    logger.warn(
      `Rejected photo: detected=${format ?? 'unknown'} ${describeFile(buffer, declaredType)}`,
    );
    throw new BadRequestException(INVALID_PHOTO_MESSAGE);
  }
  return mime;
}

/** Tipo, tamaño y primeros bytes: identifica el archivo sin registrar la foto. */
export function describeFile(buffer: Buffer, contentType: string): string {
  return `type=${contentType} size=${buffer.length} head=${buffer.subarray(0, 16).toString('hex')}`;
}
