import "server-only";

import { GoogleAuth } from "google-auth-library";
import { ApiError } from "./http";

// The private Cloud Run service that reads statement PDFs
// (services/statement-reader). It gets the path of a stored file, never the
// file itself, and only this backend's service account may call it.

export type PdfStatement = {
  account: string;
  kind: "card" | "bank";
  rows: { rowNumber: number; date: string; postedDate: string | null; description: string; amountCents: number }[];
  openingCents: number;
  closingCents: number;
  periodStart: string | null;
  periodEnd: string | null;
  warnings: string[];
};

const auth = new GoogleAuth();

/** A PDF whose layout has no rules yet. Nothing is moved. */
export class UnknownLayoutError extends ApiError {
  constructor() {
    super(
      422,
      "unknown_layout",
      "The portal doesn’t know this statement format yet, so nothing was moved. Its rules need to be written first. Then try again.",
    );
  }
}

const MESSAGES: Record<string, string> = {
  scan: "This PDF is a scan (a picture), so there is no text to read. Download the statement from the bank’s website, or type it into a CSV.",
  not_found: "The file is no longer available.",
  too_large: "This PDF is over 25 MB.",
};

export async function readPdfStatement(storagePath: string): Promise<PdfStatement> {
  const url = process.env.STATEMENT_READER_URL?.replace(/\/$/, "");
  if (!url) {
    throw new ApiError(503, "reader_missing", "Reading PDFs isn’t set up on this site yet. CSV and Excel files work.");
  }
  let response: Response;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    // Cloud Run checks this token; a reader on this computer (local development) has no check.
    if (url.startsWith("https://")) {
      const client = await auth.getIdTokenClient(url);
      headers.Authorization = `Bearer ${await client.idTokenProvider.fetchIdToken(url)}`;
    }
    response = await fetch(`${url}/read`, {
      method: "POST",
      headers,
      body: JSON.stringify({ storagePath }),
      cache: "no-store",
      signal: AbortSignal.timeout(90_000),
    });
  } catch (error) {
    console.error("Statement reader not reachable", error instanceof Error ? error.name : "");
    throw new ApiError(503, "reader_unavailable", "The PDF reader isn’t answering. Try again in a minute.");
  }
  const body = (await response.json().catch(() => null)) as
    | (PdfStatement & { error?: { code: string; message: string } })
    | null;
  if (response.ok && body && Array.isArray(body.rows)) return body;
  const code = body?.error?.code;
  if (!code) {
    console.error("Statement reader failed", response.status);
    throw new ApiError(503, "reader_unavailable", "The PDF reader isn’t answering. Try again in a minute.");
  }
  if (code === "unknown_layout") throw new UnknownLayoutError();
  throw new ApiError(response.status, code, MESSAGES[code] ?? body.error!.message);
}
