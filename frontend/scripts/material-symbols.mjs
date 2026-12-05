/**
 * Subconjunto de Material Symbols Outlined.
 *
 * La fuente completa de Google trae unos 3.800 iconos y pesa ~1,1 MB: era la
 * mitad de lo que descargaba la portada y, con preload, le quitaba ancho de
 * banda a la imagen del LCP. Este script se queda solo con los iconos que
 * aparecen en `src/` y guarda el .woff2 resultante en `src/app/fonts/`, desde
 * donde lo sirve `next/font/local` (`app/layout.tsx`).
 *
 *   npm run icons:subset
 *
 * Hay que correrlo al usar un icono nuevo: sin él, el icono sale como un hueco.
 * `src/app/fonts/materialSymbols.test.ts` falla si falta alguno.
 *
 * Qué cuenta como icono: cualquier literal de cadena o texto JSX de una sola
 * palabra en snake_case que sea un nombre válido de Material Symbols. Así se
 * cubren también los que llegan por props o datos (`icon: "pets"`,
 * `{open ? "close" : "menu"}`) sin mantener una lista a mano. Entran algunas
 * palabras que no son iconos (`title`, `select`…), pero cada una cuesta
 * unos pocos bytes.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const SRC_DIR = path.join(FRONTEND_DIR, "src");
export const FONT_FILE = path.join(
  SRC_DIR,
  "app/fonts/material-symbols-outlined.woff2",
);
export const ICONS_FILE = path.join(
  SRC_DIR,
  "app/fonts/material-symbols-icons.json",
);

/** Lista oficial de nombres (uno por línea: `nombre codepoint`). */
const CODEPOINTS_URL =
  "https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints";

/**
 * Ejes de la fuente variable: tamaño óptico fijo en 24 y grado 0, como antes
 * por defecto; grosor 100–700 porque hay iconos con `font-bold`, y relleno 0–1
 * porque `AddPetButton` usa `'FILL' 1`. Fijar los dos primeros es lo que más
 * reduce el archivo.
 */
const AXES = "opsz,wght,FILL,GRAD@24,100..700,0..1,0";

/** Google Fonts solo sirve woff2 a navegadores que lo anuncian. */
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const NAME = "[a-z][a-z0-9_]*";

/** Archivos de código de `dir`, sin tests. */
export function listSourceFiles(dir = SRC_DIR) {
  /** @type {string[]} */
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listSourceFiles(full));
    else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name))
      files.push(full);
  }
  return files;
}

/**
 * Todo lo que podría ser un icono: literales de cadena y textos JSX que son
 * una sola palabra en snake_case. El script lo cruza con la lista oficial.
 * @param {string} source
 */
export function findCandidateNames(source) {
  const names = new Set();
  for (const m of source.matchAll(new RegExp(`(["'\`])(${NAME})\\1`, "g")))
    names.add(m[2]);
  for (const m of source.matchAll(new RegExp(`>\\s*(${NAME})\\s*<`, "g")))
    names.add(m[1]);
  return names;
}

/**
 * Los usos que seguro son iconos: el contenido de un elemento
 * `.material-symbols-outlined` (palabra suelta o literales dentro de una
 * expresión) y las props o claves `icon`, `confirmIcon`… con un literal.
 * Es lo que el test exige que esté en el subconjunto.
 * @param {string} source
 */
export function findDeclaredIcons(source) {
  const names = new Set();
  const literal = new RegExp(`(["'])(${NAME})\\1`, "g");
  // El lookahead descarta rutas como `material-symbols-outlined.woff2`.
  for (const m of source.matchAll(
    /material-symbols-outlined(?![\w.-])[^>]*>([\s\S]*?)<\//g,
  )) {
    const content = m[1].trim();
    if (new RegExp(`^${NAME}$`).test(content)) names.add(content);
    else for (const q of content.matchAll(literal)) names.add(q[2]);
  }
  for (const m of source.matchAll(
    new RegExp(`\\b[A-Za-z]*[Ii]con\\s*(?::|=)\\s*\\{?\\s*(["'])(${NAME})\\1`, "g"),
  ))
    names.add(m[2]);
  return names;
}

/** @param {string} url @param {RequestInit} [init] */
async function fetchOk(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText} al pedir ${url}\n${await res.text()}`);
  }
  return res;
}

async function main() {
  const sources = listSourceFiles().map((f) => fs.readFileSync(f, "utf8"));
  const candidates = new Set(sources.flatMap((s) => [...findCandidateNames(s)]));
  const declared = new Set(sources.flatMap((s) => [...findDeclaredIcons(s)]));

  const valid = new Set(
    (await (await fetchOk(CODEPOINTS_URL)).text())
      .split("\n")
      .map((line) => line.split(" ")[0])
      .filter(Boolean),
  );

  const unknown = [...declared].filter((name) => !valid.has(name));
  if (unknown.length > 0) {
    throw new Error(
      `Estos iconos no existen en Material Symbols (¿errata?): ${unknown.join(", ")}`,
    );
  }

  // Google exige los nombres en orden alfabético.
  const icons = [...candidates].filter((name) => valid.has(name)).sort();

  const cssUrl =
    "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:" +
    `${AXES}&icon_names=${icons.join(",")}&display=block`;
  const css = await (
    await fetchOk(cssUrl, { headers: { "User-Agent": USER_AGENT } })
  ).text();
  const fontUrl = css.match(/src:\s*url\(([^)]+)\)/)?.[1];
  if (!fontUrl) throw new Error(`No hay url() en el CSS de Google:\n${css}`);
  const font = Buffer.from(await (await fetchOk(fontUrl)).arrayBuffer());

  fs.mkdirSync(path.dirname(FONT_FILE), { recursive: true });
  fs.writeFileSync(FONT_FILE, font);
  fs.writeFileSync(
    ICONS_FILE,
    JSON.stringify(
      { generatedBy: "npm run icons:subset", axes: AXES, icons },
      null,
      2,
    ) + "\n",
  );

  console.log(
    `${icons.length} iconos (${declared.size} usados de forma explícita) → ` +
      `${path.relative(FRONTEND_DIR, FONT_FILE)} (${Math.round(font.length / 1024)} KB)`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
