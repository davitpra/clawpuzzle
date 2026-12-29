import type { Pet, PetForm, PetPhoto } from "../ui/upload-step/types";
import { primaryPhotoOf } from "../ui/upload-step/types";

export interface PetPayload {
  name?: string;
  breed?: string;
  age?: number;
}

/** Llamadas que necesita el guardado; inyectadas para poder probarlo sin red. */
export interface PetApi {
  createPet(payload: PetPayload): Promise<Pet>;
  updatePet(petId: string, payload: PetPayload): Promise<Pet>;
  uploadPhoto(petId: string, file: File, isPrimary: boolean): Promise<PetPhoto>;
  deletePhoto(petId: string, photoId: string): Promise<unknown>;
  makePrimary(petId: string, photoId: string): Promise<unknown>;
}

/**
 * Lo que ya quedó guardado en envíos que no llegaron a generar. Un reintento
 * continúa desde aquí en vez de crear otra mascota o resubir las mismas fotos.
 */
export interface PetSaveProgress {
  createdPet: Pet | null;
  /** Fotos ya subidas, por mascota y archivo. */
  uploads: Map<string, Map<File, PetPhoto>>;
}

export function newPetSaveProgress(): PetSaveProgress {
  return { createdPet: null, uploads: new Map() };
}

/** Llamar cuando la generación ya se creó: el siguiente envío parte de cero. */
export function finishPetSave(progress: PetSaveProgress, petId: string) {
  if (progress.createdPet?.id === petId) progress.createdPet = null;
  progress.uploads.delete(petId);
}

function hasStatus(err: unknown, ...statuses: number[]): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === "number" && statuses.includes(status);
}

async function resolvePet(
  api: PetApi,
  progress: PetSaveProgress,
  form: PetForm,
  activePet: Pet | null,
): Promise<Pet> {
  const details = {
    breed: form.breed.trim() || undefined,
    age: form.age ? parseInt(form.age) : undefined,
  };
  if (activePet) return api.updatePet(activePet.id, details);

  const payload = { name: form.name.trim(), ...details };
  const created = progress.createdPet;
  if (created) {
    try {
      return await api.updatePet(created.id, payload);
    } catch (err) {
      // Ya no existe, o era de la sesión de invitado y ahora hay cuenta: se
      // crea de nuevo.
      if (!hasStatus(err, 403, 404)) throw err;
      finishPetSave(progress, created.id);
    }
  }

  const pet = await api.createPet(payload);
  progress.createdPet = pet;
  return pet;
}

/**
 * Crea o actualiza la mascota y deja subidas exactamente las fotos elegidas,
 * anotando cada avance en `progress`. Devuelve la mascota y el id de su foto
 * principal.
 */
export async function savePet(
  api: PetApi,
  progress: PetSaveProgress,
  {
    form,
    activePet,
    photos,
  }: { form: PetForm; activePet: Pet | null; photos: File[] },
): Promise<{ pet: Pet; petPhotoId: string | null }> {
  const pet = await resolvePet(api, progress, form, activePet);

  const uploaded = progress.uploads.get(pet.id) ?? new Map<File, PetPhoto>();
  progress.uploads.set(pet.id, uploaded);

  // Fotos de un intento anterior que el usuario quitó. Van antes de subir las
  // nuevas porque cuentan para el tope del backend (MAX_PET_PHOTOS = 4). Si la
  // foto ya se muestra como guardada, quitarla es cosa del usuario.
  const savedIds = new Set(activePet?.photos?.map((p) => p.id));
  for (const [file, photo] of [...uploaded]) {
    if (photos.includes(file) || savedIds.has(photo.id)) continue;
    try {
      await api.deletePhoto(pet.id, photo.id);
    } catch (err) {
      if (!hasStatus(err, 404)) throw err;
    }
    uploaded.delete(file);
  }

  // Las fotos guardadas van primero en la cuadrícula y la principal es una de
  // ellas: las nuevas se suben como secundarias. Si no hay ninguna guardada, la
  // primera nueva es la principal.
  const existingPrimary = activePet ? primaryPhotoOf(activePet) : null;
  for (const [i, file] of photos.entries()) {
    if (uploaded.has(file)) continue;
    const isPrimary = !existingPrimary && i === 0;
    const photo = await api.uploadPhoto(pet.id, file, isPrimary);
    // El backend desmarca la principal anterior al subir otra.
    if (isPrimary) {
      for (const [f, p] of uploaded) uploaded.set(f, { ...p, isPrimary: false });
    }
    uploaded.set(file, { ...photo, isPrimary });
  }

  const first = photos.length > 0 ? uploaded.get(photos[0]) : undefined;
  // Al reintentar pudo cambiar el orden: la primera ya estaba subida, pero otra
  // quedó marcada como principal.
  if (!existingPrimary && first && !first.isPrimary) {
    await api.makePrimary(pet.id, first.id);
    for (const [file, photo] of uploaded) {
      uploaded.set(file, { ...photo, isPrimary: photo.id === first.id });
    }
  }

  return { pet, petPhotoId: existingPrimary?.id ?? first?.id ?? null };
}
