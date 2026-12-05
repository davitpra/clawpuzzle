import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ICONS_FILE,
  SRC_DIR,
  findCandidateNames,
  findDeclaredIcons,
  listSourceFiles,
} from "../../../scripts/material-symbols.mjs";

describe("findDeclaredIcons", () => {
  it("lee el icono escrito dentro del span", () => {
    const source = `<span className="material-symbols-outlined text-[18px]">
      local_shipping
    </span>`;
    expect([...findDeclaredIcons(source)]).toEqual(["local_shipping"]);
  });

  it("lee los dos lados de una expresión condicional", () => {
    const source = `<span className={\`material-symbols-outlined \${cls}\`}>
      {open ? "close" : "menu"}
    </span>`;
    expect([...findDeclaredIcons(source)].sort()).toEqual(["close", "menu"]);
  });

  it("lee las props y claves con nombre de icono", () => {
    const source = `
      const tabs = [{ label: "Pedidos", icon: "receipt_long" }];
      <SectionHeading icon="location_on" title="Dirección" />
      function Dialog({ confirmIcon = "delete" }) {}
    `;
    expect([...findDeclaredIcons(source)].sort()).toEqual([
      "delete",
      "location_on",
      "receipt_long",
    ]);
  });

  it("no confunde la ruta de la fuente con la clase", () => {
    const source = `localFont({ src: "./fonts/material-symbols-outlined.woff2" });
      <html lang="es">`;
    expect([...findDeclaredIcons(source)]).toEqual([]);
  });
});

describe("findCandidateNames", () => {
  it("toma literales y textos de una palabra, no frases", () => {
    const source = `const a = "pets"; <p>Elige un estilo</p> <b>check</b>`;
    expect([...findCandidateNames(source)].sort()).toEqual(["check", "pets"]);
  });
});

describe("subconjunto de Material Symbols", () => {
  it("incluye todos los iconos que usa el código", () => {
    const { icons } = JSON.parse(fs.readFileSync(ICONS_FILE, "utf8")) as {
      icons: string[];
    };
    const included = new Set(icons);

    const missing: string[] = [];
    for (const file of listSourceFiles()) {
      for (const name of findDeclaredIcons(fs.readFileSync(file, "utf8"))) {
        if (!included.has(name)) {
          missing.push(`${name} (${path.relative(SRC_DIR, file)})`);
        }
      }
    }

    // Si falla: corre `npm run icons:subset` y commitea la fuente y la lista.
    expect(missing).toEqual([]);
  });
});
