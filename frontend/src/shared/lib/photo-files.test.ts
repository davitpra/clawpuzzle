import { describe, expect, it } from "vitest";
import { photoRejection } from "./photo-files";

const reject = (name: string, type: string, size = 10) =>
  photoRejection({ name, type, size });

describe("photoRejection", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("acepta %s", (type) => {
    expect(reject("luna", type)).toBeNull();
  });

  it("dice qué archivo falló y por qué", () => {
    expect(reject("logo.svg", "image/svg+xml")).toBe(
      "«logo.svg» es un archivo SVG. Usa JPG, PNG o WebP.",
    );
    expect(reject("luna.jpg", "image/jpeg", 0)).toBe(
      "«luna.jpg» está vacío o dañado. Prueba con otra foto.",
    );
    expect(reject("carpeta", "")).toBe(
      "«carpeta» no es una foto válida. Usa JPG, PNG o WebP.",
    );
  });

  // Algunos navegadores no conocen HEIC y dejan el tipo vacío.
  it.each(["image/heic", ""])("explica cómo convertir un HEIC (%j)", (type) => {
    expect(reject("IMG_2041.heic", type)).toContain("está en formato HEIC");
  });
});
