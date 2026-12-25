import "server-only";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  // Never echo internal errors (they can contain data) to the browser.
  const code = (error as { code?: string } | null)?.code;
  // Database errors can quote values (e.g. "Key (email)=(…)"): mask them.
  const message = error instanceof Error ? error.message : "";
  const redacted = message
    .replace(/=\([^)]*\)/g, "=(…)")
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
    .slice(0, 500);
  // A short reference ties what the person sees to the server log line.
  const reference = Math.random().toString(36).slice(2, 8).toUpperCase();
  console.error("Unhandled API error", `ref=${reference}`, code ?? "", redacted);
  const duplicate = /duplicate key|unique constraint|already exists/i.test(message);
  return Response.json(
    {
      error: {
        code: duplicate ? "conflict" : "internal",
        message: duplicate
          ? `That conflicts with something that already exists, so nothing was saved. (Ref ${reference})`
          : `Something went wrong on our side, so it wasn’t saved. Try again. If it keeps happening, report it with reference ${reference}.`,
      },
    },
    { status: duplicate ? 409 : 500 },
  );
}

/** Largest JSON body accepted (a 3,000-row statement import is ~1 MB). */
const MAX_JSON_BYTES = 4 * 1024 * 1024;

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get("content-length") ?? "0") > MAX_JSON_BYTES) {
    throw new ApiError(413, "too_large", "The request is too large.");
  }
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {
    // fall through
  }
  throw new ApiError(400, "invalid_body", "The request body must be a JSON object.");
}

export function optionalString(value: unknown, field: string, maxLength: number) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw new ApiError(400, "invalid_field", `${field} must be text.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new ApiError(400, "invalid_field", `${field} must be ${maxLength} characters or fewer.`);
  }
  return trimmed.length > 0 ? trimmed : null;
}

export function requiredString(value: unknown, field: string, maxLength: number) {
  const result = optionalString(value, field, maxLength);
  if (!result) {
    throw new ApiError(400, "missing_field", `${field} is required.`);
  }
  return result;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requiredEmail(value: unknown, field: string) {
  const email = requiredString(value, field, 254).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new ApiError(400, "invalid_email", `${field} must be a valid email address.`);
  }
  return email;
}

export function isUniqueViolation(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return /duplicate key|unique constraint|already exists/i.test(message);
}

// Data Connect returns UUIDs as 32 hex characters without dashes; IDs we
// generate with randomUUID() include dashes. Accept both forms.
const UUID_PATTERN = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

export function isUuid(value: string) {
  return UUID_PATTERN.test(value);
}
