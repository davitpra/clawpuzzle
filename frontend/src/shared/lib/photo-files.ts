// Formatos de foto que acepta el backend. Los mensajes siguen a los de
// backend/src/common/utils/photo-file.util.ts, que valida el contenido real.
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Para el `accept` de los inputs. Listarlos (en vez de `image/*`) hace que iOS
// convierta las fotos HEIC a JPEG al elegirlas desde la galería.
export const PHOTO_ACCEPT = PHOTO_TYPES.join(",");

/**
 * Por qué no se puede usar un archivo como foto, o null si es válido. `accept`
 * no filtra lo que se arrastra ni impide elegir "todos los archivos".
 */
export function photoRejection(
  file: Pick<File, "name" | "type" | "size">,
): string | null {
  const { name, type, size } = file;
  if (PHOTO_TYPES.includes(type)) {
    return size > 0
      ? null
      : `«${name}» está vacío o dañado. Prueba con otra foto.`;
  }

  const extension = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toUpperCase();
  if (
    /^image\/hei[cf]/.test(type) ||
    extension === "HEIC" ||
    extension === "HEIF"
  ) {
    return `«${name}» está en formato HEIC. Conviértela a JPG o haz una captura de pantalla de la foto.`;
  }
  return extension
    ? `«${name}» es un archivo ${extension}. Usa JPG, PNG o WebP.`
    : `«${name}» no es una foto válida. Usa JPG, PNG o WebP.`;
}
