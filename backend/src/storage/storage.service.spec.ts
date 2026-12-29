import { BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { StorageService } from './storage.service';

jest.mock('cloudinary', () => ({
  v2: { config: jest.fn(), uploader: { upload_stream: jest.fn() } },
}));

describe('StorageService.upload', () => {
  const service = new StorageService({
    get: jest.fn(),
  } as never as ConfigService);
  const respond = (error: unknown, result?: unknown) =>
    (cloudinary.uploader.upload_stream as jest.Mock).mockImplementation(
      (_options, callback: (e: unknown, r?: unknown) => void) => ({
        end: () => callback(error, result),
      }),
    );
  let logError: jest.SpyInstance;

  beforeEach(() => {
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  const upload = () =>
    service.upload('pets/a', Buffer.from('<svg'), 'image/svg+xml');

  it('devuelve la URL cuando la subida funciona', async () => {
    respond(undefined, { secure_url: 'https://x/a.jpg' });
    await expect(upload()).resolves.toBe('https://x/a.jpg');
  });

  it('traduce un 400 de Cloudinary a 400 y registra el archivo', async () => {
    respond({ http_code: 400, message: 'Resource is invalid' });
    await expect(upload()).rejects.toThrow(BadRequestException);
    expect(logError).toHaveBeenCalledWith(
      expect.stringContaining('head=3c737667'),
    );
  });

  it('mantiene como error de servidor los demás fallos', async () => {
    respond({ http_code: 500, message: 'General Error' });
    const error: unknown = await upload().catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(BadRequestException);
    expect((error as Error).message).toBe('General Error');
  });
});
