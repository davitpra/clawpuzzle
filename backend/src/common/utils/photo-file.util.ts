import { BadRequestException, Logger } from '@nestjs/common';
import sharp from 'sharp';

const logger = new Logger('PhotoFile');

const MIME_BY_FORMAT: Record<string, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const PHOTO_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

/**
 * Identifica una foto por su contenido y devuelve su tipo real. El `mimetype`
 * de multer lo declara el navegador (según la extensión), así que no sirve para
 * validar: un SVG o un HEIC renombrado lo pasarían.
 *
 * Si no es una foto admitida lanza un 400 cuyo mensaje, ya redactado para el
 * usuario, dice qué archivo falló y por qué. Solo lee la cabecera; no garantiza
 * que el resto del archivo esté íntegro.
 */
export async function detectPhotoMime(file: UploadedPhoto): Promise<string> {
  let format: string | undefined;
  try {
    format = (await sharp(file.buffer).metadata()).format;
  } catch {
    // sharp no reconoce el archivo (o está vacío): se rechaza abajo.
  }

  const mime = format ? MIME_BY_FORMAT[format] : undefined;
  if (mime) return mime;

  const label = sniffFormat(file.buffer) ?? format?.toUpperCase();
  logger.warn(
    `Rejected photo: detected=${label ?? 'unknown'} ${describeFile(file.buffer, file.mimetype)}`,
  );
  throw new BadRequestException(
    rejectionMessage(uploadedFileName(file.originalname), label),
  );
}

function rejectionMessage(name: string, label?: string): string {
  if (!label) return `«${name}» está vacío o dañado. Prueba con otra foto.`;

  const extension = name.split('.').pop()!.toLowerCase();
  if (PHOTO_EXTENSIONS.includes(extension)) {
    const claimed = extension === 'jpeg' ? 'JPG' : extension.toUpperCase();
    return `«${name}» no es un ${claimed}: en realidad es ${label}. Usa JPG, PNG o WebP.`;
  }
  if (label === 'HEIC') {
    return `«${name}» está en formato HEIC. Conviértela a JPG o haz una captura de pantalla de la foto.`;
  }
  return `«${name}» es un archivo ${label}. Usa JPG, PNG o WebP.`;
}

/** Formatos que sharp no abre (SVG roto, PDF) o no distingue (HEIC y AVIF). */
function sniffFormat(buffer: Buffer): string | undefined {
  const head = buffer.subarray(0, 1024).toString('latin1');
  if (head.startsWith('%PDF')) return 'PDF';
  if (/<svg[\s>]/i.test(head)) return 'SVG';
  if (head.slice(4, 8) === 'ftyp') {
    const brand = head.slice(8, 12);
    if (/^avi[fs]$/.test(brand)) return 'AVIF';
    if (/^(hei[cmxs]|hev[cmxs]|mif1|msf1)$/.test(brand)) return 'HEIC';
  }
  return undefined;
}

/** multer entrega el nombre en latin1: sin esto «ñandú.jpg» sale ilegible. */
export function uploadedFileName(originalName: string): string {
  const isLatin1 = [...originalName].every((c) => c.charCodeAt(0) <= 0xff);
  return isLatin1
    ? Buffer.from(originalName, 'latin1').toString('utf8')
    : originalName;
}

/** Tipo, tamaño y primeros bytes: identifica el archivo sin registrar la foto. */
export function describeFile(buffer: Buffer, contentType: string): string {
  return `type=${contentType} size=${buffer.length} head=${buffer.subarray(0, 16).toString('hex')}`;
}
