import { describe, expect, it } from "vitest";
import {
  INVALID_PHOTO_MESSAGE,
  isAcceptedPhoto,
  rejectedPhotosMessage,
} from "./photo-files";

describe("isAcceptedPhoto", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("acepta %s", (type) => {
    expect(isAcceptedPhoto({ type })).toBe(true);
  });

  it.each(["image/svg+xml", "image/heic", "application/pdf", ""])(
    "rechaza %j",
    (type) => {
      expect(isAcceptedPhoto({ type })).toBe(false);
    },
  );
});

describe("rejectedPhotosMessage", () => {
  it("solo avisa si se descartó algo", () => {
    expect(rejectedPhotosMessage(0)).toBeNull();
    expect(rejectedPhotosMessage(1)).toBe(INVALID_PHOTO_MESSAGE);
    expect(rejectedPhotosMessage(3)).toContain("3 archivos");
  });
});
