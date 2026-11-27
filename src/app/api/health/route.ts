import { renderPages } from "@/server/pdf/render";
import { pingDb } from "@/server/queries/health";

// Deploy smoke check and daily keep-alive (the cron in vercel.json): renders a blank in-memory PDF page through PDF.js,
// @napi-rs/canvas and sharp, proving the native modules load in this region, and runs `select 1`, so the database is
// reachable and a free-plan Supabase project never sits idle long enough to pause. No auth, no data, nothing stored.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BLANK_PDF = new TextEncoder().encode(
  ["%PDF-1.4", "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj", "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj", "trailer << /Root 1 0 R >>", "%%EOF"].join("\n"),
);

/** Error code or name only (ENOTFOUND, 28P01, …): never the message, which can carry connection details. Drizzle wraps
 * the driver's error in `cause`, so the code is looked for there too. */
const failure = (e: unknown): string => {
  if (!(e instanceof Error)) return "error";
  if ("code" in e && typeof e.code === "string") return e.code;
  return e.cause instanceof Error ? failure(e.cause) : e.name;
};

export async function GET() {
  const started = performance.now();
  const [pdf, database] = await Promise.allSettled([
    renderPages(BLANK_PDF, "pdf"),
    pingDb(),
  ]);
  const ok = pdf.status === "fulfilled" && database.status === "fulfilled";
  return Response.json(
    {
      ok,
      pdfRender: pdf.status === "rejected" ? failure(pdf.reason) : pdf.value[0] ? `${pdf.value[0].width}x${pdf.value[0].height} webp` : "no page",
      db: database.status === "rejected" ? failure(database.reason) : "ok",
      region: process.env.VERCEL_REGION ?? "local",
      ms: Math.round(performance.now() - started),
    },
    { status: ok ? 200 : 503 },
  );
}
