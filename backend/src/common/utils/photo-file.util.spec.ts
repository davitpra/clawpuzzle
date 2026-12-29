import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { describeFile, detectPhotoMime } from './photo-file.util';

const image = () =>
  sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } });

describe('detectPhotoMime', () => {
  it('reconoce JPEG, PNG y WebP por su contenido', async () => {
    expect(
      await detectPhotoMime(await image().jpeg().toBuffer(), 'image/jpeg'),
    ).toBe('image/jpeg');
    expect(
      await detectPhotoMime(await image().png().toBuffer(), 'image/jpeg'),
    ).toBe('image/png');
    expect(
      await detectPhotoMime(await image().webp().toBuffer(), 'image/jpeg'),
    ).toBe('image/webp');
  });

  it.each([
    [
      'SVG válido',
      '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>',
    ],
    ['SVG roto', '<svg xmlns="http://www.w3.org/2000/svg"><rect'],
    ['texto', 'hola'],
    ['vacío', ''],
  ])('rechaza %s con 400', async (_name, content) => {
    await expect(
      detectPhotoMime(Buffer.from(content), 'image/jpeg'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza imágenes reales de otro formato', async () => {
    const avif = await image().avif().toBuffer();
    await expect(detectPhotoMime(avif, 'image/jpeg')).rejects.toThrow(
      BadRequestException,
    );
  });
});

describe('describeFile', () => {
  it('incluye tipo, tamaño y primeros bytes', () => {
    expect(describeFile(Buffer.from('<svg'), 'image/svg+xml')).toBe(
      'type=image/svg+xml size=4 head=3c737667',
    );
  });
});
