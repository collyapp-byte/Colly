export const instant = false;
import { connection } from "next/server";
import { getCurrentAgent } from "@/lib/agent-auth";
import { renderAgentCertificationBadgeSvg } from "@/lib/agent-certification-badge";
import {
  certificationBadgeHeaders,
  collyLogoDataUri,
} from "@/lib/badge-assets";
import {
  badgeFontFaceCss,
  badgeFontFiles,
  ensureBadgeFontconfig,
} from "@/lib/badge-fonts";

/**
 * Downloads the signed-in agent's "Certified Agent" badge as a 500x500 PNG for
 * sharing (e.g. on LinkedIn).
 *
 * Gated on certification: a signed-in agent who has not passed the final exam
 * gets a 403, so only certified agents can download the badge.
 */
export async function GET() {
  await connection();
  try {
    const agent = await getCurrentAgent();
    if (!agent) {
      return Response.json({ error: "Not signed in" }, { status: 401 });
    }
    if (agent.certifiedAt === null) {
      return Response.json(
        { error: "You are not certified yet." },
        { status: 403 },
      );
    }

    const logoSrc = await collyLogoDataUri();
    const fontCss = await badgeFontFaceCss();
    const svg = renderAgentCertificationBadgeSvg({
      fullName: agent.fullName,
      year: new Date().getFullYear(),
      logoSrc,
      fontCss,
    });

    const png = await svgToPng(svg, badgeFontFiles());
    if (!png) {
      return Response.json(
        { error: "PNG generation is unavailable on this deployment." },
        { status: 501 },
      );
    }

    return new Response(new Uint8Array(png), {
      headers: certificationBadgeHeaders(agent.agentNumber),
    });
  } catch (error) {
    console.error("[GET /api/agents/certificate/badge]", error);
    return Response.json(
      { error: "Failed to build the badge image" },
      { status: 500 },
    );
  }
}

/**
 * Rasterises the badge SVG to a 500x500 PNG. Tries `sharp` and falls back to
 * `@resvg/resvg-js`; returns null when neither can be used.
 */
async function svgToPng(
  svg: string,
  fontFiles: string[],
): Promise<Buffer | null> {
  try {
    // resvg takes the font files explicitly, so it never depends on the host's
    // fontconfig and cannot fall back to tofu boxes.
    const spec = ["@resvg", "resvg-js"].join("/");
    const { Resvg } = await import(spec);
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: 500 },
      font: {
        fontFiles,
        loadSystemFonts: false,
        defaultFontFamily: "Inter",
      },
    });
    return Buffer.from(resvg.render().asPng());
  } catch (error) {
    console.warn(
      "[certificate/badge] @resvg/resvg-js unavailable, trying sharp:",
      error instanceof Error ? error.message : error,
    );
  }

  try {
    await ensureBadgeFontconfig();
    const sharp = (await import("sharp")).default;
    return await sharp(Buffer.from(svg)).resize(500, 500).png().toBuffer();
  } catch (error) {
    console.warn(
      "[certificate/badge] sharp unavailable:",
      error instanceof Error ? error.message : error,
    );
  }

  return null;
}
