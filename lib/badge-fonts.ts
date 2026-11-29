import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * Fonts for the server-rendered badge and certificate artwork.
 *
 * `@resvg/resvg-js` does not read the host's fontconfig database, and a minimal
 * container often has no Helvetica/Arial at all — which is what turned names
 * into "□□□□□" in a downloaded PNG. We ship Inter locally (copied from the
 * Prisma dashboard's own Inter files) and do three things:
 *
 * 1. embed the font as a base64 `@font-face` inside the SVG `<defs>`, so any
 *    renderer that honours CSS data URIs has the glyphs;
 * 2. hand the `.woff2` paths to resvg explicitly via `font.fontFiles`;
 * 3. point fontconfig at the same directory for sharp/librsvg builds.
 */

export const BADGE_FONT_FAMILY = "Inter";

const FONT_DIR = path.join(process.cwd(), "public", "fonts");

const FONT_FILES = [
  { file: "inter-latin-400-normal.woff2", weight: 400 },
  { file: "inter-latin-600-normal.woff2", weight: 600 },
] as const;

export function badgeFontFiles(): string[] {
  return FONT_FILES.map(({ file }) => path.join(FONT_DIR, file));
}

let cachedCss: string | null = null;

/** `@font-face` rules with base64 sources, ready to drop inside `<defs>`. */
export async function badgeFontFaceCss(): Promise<string> {
  if (cachedCss !== null) return cachedCss;

  const rules = await Promise.all(
    FONT_FILES.map(async ({ file, weight }) => {
      try {
        const data = await readFile(path.join(FONT_DIR, file));
        return `@font-face{font-family:'${BADGE_FONT_FAMILY}';font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${data.toString("base64")}) format('woff2');}`;
      } catch {
        return "";
      }
    }),
  );

  cachedCss = rules.filter(Boolean).join("");
  return cachedCss;
}

/** Injects the font CSS and family into a static badge SVG. */
export function embedBadgeFonts(svg: string, css: string): string {
  if (!css) return svg;
  const withFamily = svg.replace(
    /font-family="Helvetica, Arial, sans-serif"/g,
    `font-family="${BADGE_FONT_FAMILY}, Helvetica, Arial, sans-serif"`,
  );
  return withFamily.replace(
    /<svg([^>]*)>/,
    `<svg$1><defs><style type="text/css"><![CDATA[${css}]]></style></defs>`,
  );
}

let fontconfigReady: Promise<void> | null = null;

/**
 * Gives sharp/librsvg a fontconfig database that includes `public/fonts`.
 * Best-effort: a read-only temp dir must not fail the download.
 */
export async function ensureBadgeFontconfig(): Promise<void> {
  if (process.platform !== "linux") return;
  if (fontconfigReady) return fontconfigReady;

  fontconfigReady = (async () => {
    try {
      const cacheDir = path.join(tmpdir(), "colly-font-cache");
      await mkdir(cacheDir, { recursive: true });
      const confPath = path.join(tmpdir(), "colly-fonts.conf");
      await writeFile(
        confPath,
        `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${FONT_DIR}</dir>
  <cachedir>${cacheDir}</cachedir>
</fontconfig>
`,
      );
      process.env.FONTCONFIG_FILE = confPath;
    } catch {
      /* best effort */
    }
  })();

  return fontconfigReady;
}
