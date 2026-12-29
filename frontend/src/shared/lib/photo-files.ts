// Formatos de foto que acepta el backend (backend/src/common/utils/photo-file.util.ts).
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Para el `accept` de los inputs. Listarlos (en vez de `image/*`) hace que iOS
// convierta las fotos HEIC a JPEG al elegirlas desde la galería.
export const PHOTO_ACCEPT = PHOTO_TYPES.join(",");

export const INVALID_PHOTO_MESSAGE =
  "Ese archivo no es una foto válida. Usa JPG, PNG o WebP.";

// `accept` no filtra lo que se arrastra ni impide elegir "todos los archivos".
export function isAcceptedPhoto(file: Pick<File, "type">): boolean {
  return PHOTO_TYPES.includes(file.type);
}

/** Aviso para los archivos descartados, o null si se aceptaron todos. */
export function rejectedPhotosMessage(count: number): string | null {
  if (count === 0) return null;
  if (count === 1) return INVALID_PHOTO_MESSAGE;
  return `${count} archivos no son fotos válidas. Usa JPG, PNG o WebP.`;
}
