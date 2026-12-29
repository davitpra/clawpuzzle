import { BadRequestException, Logger } from '@nestjs/common';
import sharp from 'sharp';
import {
  describeFile,
  detectPhotoMime,
  uploadedFileName,
} from './photo-file.util';

const image = () =>
  sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } });

const detect = (buffer: Buffer, originalname = 'luna.jpg') =>
  detectPhotoMime({ buffer, originalname, mimetype: 'image/jpeg' });

const heic = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypheic'),
  Buffer.alloc(50),
]);

describe('detectPhotoMime', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('reconoce JPEG, PNG y WebP por su contenido', async () => {
    expect(await detect(await image().jpeg().toBuffer())).toBe('image/jpeg');
    expect(await detect(await image().png().toBuffer())).toBe('image/png');
    expect(await detect(await image().webp().toBuffer())).toBe('image/webp');
  });

  it.each([
    [
      'SVG válido',
      'logo.svg',
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>',
      ),
      '«logo.svg» es un archivo SVG. Usa JPG, PNG o WebP.',
    ],
    [
      'SVG roto',
      'logo.svg',
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect'),
      '«logo.svg» es un archivo SVG. Usa JPG, PNG o WebP.',
    ],
    [
      'HEIC',
      'IMG_2041.heic',
      heic,
      '«IMG_2041.heic» está en formato HEIC. Conviértela a JPG o haz una captura de pantalla de la foto.',
    ],
    [
      'HEIC renombrado',
      'luna.jpg',
      heic,
      '«luna.jpg» no es un JPG: en realidad es HEIC. Usa JPG, PNG o WebP.',
    ],
    [
      'texto',
      'luna.jpg',
      Buffer.from('hola'),
      '«luna.jpg» está vacío o dañado. Prueba con otra foto.',
    ],
    [
      'vacío',
      'luna.jpg',
      Buffer.alloc(0),
      '«luna.jpg» está vacío o dañado. Prueba con otra foto.',
    ],
  ])('explica el rechazo: %s', async (_case, name, buffer, message) => {
    const error: unknown = await detect(buffer, name).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as Error).message).toBe(message);
  });

  it('distingue AVIF de HEIC', async () => {
    const avif = await image().avif().toBuffer();
    await expect(detect(avif, 'luna.avif')).rejects.toThrow(
      '«luna.avif» es un archivo AVIF.',
    );
  });
});

describe('uploadedFileName', () => {
  it('recupera las tildes que multer entrega en latin1', () => {
    const raw = Buffer.from('ñandú.jpg', 'utf8').toString('latin1');
    expect(uploadedFileName(raw)).toBe('ñandú.jpg');
  });

  it('respeta un nombre que ya viene en unicode', () => {
    expect(uploadedFileName('ł🐶.jpg')).toBe('ł🐶.jpg');
  });
});

describe('describeFile', () => {
  it('incluye tipo, tamaño y primeros bytes', () => {
    expect(describeFile(Buffer.from('<svg'), 'image/svg+xml')).toBe(
      'type=image/svg+xml size=4 head=3c737667',
    );
  });
});
