import { beforeEach, describe, expect, it } from "vitest";
import type { Pet, PetPhoto } from "../ui/upload-step/types";
import {
  finishPetSave,
  newPetSaveProgress,
  savePet,
  type PetApi,
  type PetSaveProgress,
} from "./savePet";

const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });
const form = (name = "Luna") => ({ name, breed: "", age: "" });
const httpError = (status: number) =>
  Object.assign(new Error(`HTTP ${status}`), { status });

/** Backend en memoria con las mismas reglas de principal que PetsService. */
function fakeBackend() {
  const pets = new Map<string, Pet & { photos: PetPhoto[] }>();
  const broken = new Set<File>();
  let uploads = 0;
  let ids = 0;
  const get = (id: string) => {
    const pet = pets.get(id);
    if (!pet) throw httpError(404);
    return pet;
  };
  const clearPrimary = (id: string) =>
    get(id).photos.forEach((p) => (p.isPrimary = false));
  const api: PetApi = {
    async createPet(payload) {
      const pet = { id: `pet-${++ids}`, name: payload.name!, photos: [] };
      pets.set(pet.id, pet);
      return structuredClone(pet);
    },
    async updatePet(id, payload) {
      const pet = get(id);
      if (payload.name) pet.name = payload.name;
      return structuredClone(pet);
    },
    async uploadPhoto(id, f, isPrimary) {
      if (broken.has(f)) throw httpError(400);
      if (get(id).photos.length >= 4) throw httpError(400);
      if (isPrimary) clearPrimary(id);
      uploads++;
      const photo = { id: `photo-${++ids}`, photoUrl: f.name, isPrimary };
      get(id).photos.push(photo);
      return { ...photo };
    },
    async deletePhoto(id, photoId) {
      const pet = get(id);
      pet.photos = pet.photos.filter((p) => p.id !== photoId);
    },
    async makePrimary(id, photoId) {
      clearPrimary(id);
      get(id).photos.find((p) => p.id === photoId)!.isPrimary = true;
    },
  };
  return {
    api,
    pets,
    broken,
    uploadCount: () => uploads,
    names: (id: string) => get(id).photos.map((p) => p.photoUrl),
    primary: (id: string) =>
      get(id).photos.filter((p) => p.isPrimary).map((p) => p.photoUrl),
  };
}

describe("savePet", () => {
  const [a, b, c, d] = ["a.jpg", "b.jpg", "c.jpg", "d.jpg"].map(file);
  let backend: ReturnType<typeof fakeBackend>;
  let progress: PetSaveProgress;
  const save = (photos: File[], activePet: Pet | null = null, name?: string) =>
    savePet(backend.api, progress, { form: form(name), activePet, photos });

  beforeEach(() => {
    backend = fakeBackend();
    progress = newPetSaveProgress();
  });

  it("reintentar sin la foto mala usa la misma mascota y no resube", async () => {
    backend.broken.add(b);
    await expect(save([a, b, c])).rejects.toThrow();

    const { pet, petPhotoId } = await save([a, c], null, "Lunita");

    expect(backend.pets.size).toBe(1);
    expect(backend.pets.get(pet.id)!.name).toBe("Lunita");
    expect(backend.names(pet.id)).toEqual(["a.jpg", "c.jpg"]);
    expect(backend.uploadCount()).toBe(2);
    expect(petPhotoId).toBe(backend.pets.get(pet.id)!.photos[0].id);
  });

  it("si falló la generación, el reintento no vuelve a guardar nada", async () => {
    const first = await save([a, b]);
    const second = await save([a, b]);
    expect(second.pet.id).toBe(first.pet.id);
    expect(second.petPhotoId).toBe(first.petPhotoId);
    expect(backend.uploadCount()).toBe(2);
  });

  it("borra las fotos subidas que se quitaron y mueve la principal", async () => {
    await save([a, b, c, d]);
    const { pet } = await save([c, b]);
    expect(backend.names(pet.id)).toEqual(["b.jpg", "c.jpg"]);
    expect(backend.primary(pet.id)).toEqual(["c.jpg"]);

    await save([a, c]);
    expect(backend.primary(pet.id)).toEqual(["a.jpg"]);
    await save([c, a]);
    expect(backend.primary(pet.id)).toEqual(["c.jpg"]);
  });

  it("tras generar, la siguiente mascota es nueva", async () => {
    const first = await save([a]);
    finishPetSave(progress, first.pet.id);
    const second = await save([a]);
    expect(second.pet.id).not.toBe(first.pet.id);
  });

  it.each([403, 404])("crea otra si la anterior ya no es suya (%i)", async (s) => {
    const first = await save([a]);
    const { updatePet } = backend.api;
    backend.api.updatePet = async (id, payload) => {
      if (id === first.pet.id) throw httpError(s);
      return updatePet(id, payload);
    };
    const second = await save([a]);
    expect(second.pet.id).not.toBe(first.pet.id);
    expect(backend.names(second.pet.id)).toEqual(["a.jpg"]);
  });

  it("no crea otra mascota ante un fallo pasajero", async () => {
    await save([a]);
    backend.api.updatePet = async () => {
      throw httpError(500);
    };
    await expect(save([a])).rejects.toThrow("HTTP 500");
    expect(backend.pets.size).toBe(1);
  });

  it("con mascota guardada respeta sus fotos y no duplica las nuevas", async () => {
    const saved = await save([a]);
    finishPetSave(progress, saved.pet.id);
    const activePet = structuredClone(backend.pets.get(saved.pet.id)!);

    backend.broken.add(c);
    await expect(save([b, c], activePet)).rejects.toThrow();
    const { petPhotoId } = await save([b, d], activePet);

    expect(backend.names(activePet.id)).toEqual(["a.jpg", "b.jpg", "d.jpg"]);
    expect(backend.primary(activePet.id)).toEqual(["a.jpg"]);
    expect(petPhotoId).toBe(activePet.photos[0].id);
  });

  it("no borra una foto que ya se muestra como guardada", async () => {
    await save([a]);
    const activePet = structuredClone([...backend.pets.values()][0]);
    await save([b], activePet);
    expect(backend.names(activePet.id)).toEqual(["a.jpg", "b.jpg"]);
  });
});
