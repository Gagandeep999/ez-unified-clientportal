import { jsonError, optionalString, readJson } from "@/server/http";
import { markFormatNeeded } from "@/server/statementDb";
import { UnknownLayoutError } from "@/server/statementReader";
import {
  accountNameFor,
  findDuplicates,
  loadStatement,
  parseReadOptions,
  readStatement,
  reasonsToCheck,
} from "@/server/statements";

/**
 * Staff: what moving this file would add. Nothing is added here. A PDF in an
 * unknown format is marked, so staff can find it again once its rules exist.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; documentId: string }> },
) {
  try {
    const { workspaceId, documentId } = await params;
    const body = await readJson(request);
    const { document, caller, book } = await loadStatement(request, workspaceId, documentId);
    const reading = await readStatement(document, parseReadOptions(body)).catch(async (error: unknown) => {
      if (error instanceof UnknownLayoutError) {
        await markFormatNeeded({ workspaceId, documentId: document.id, actorId: caller.uid });
      }
      throw error;
    });
    const accountName = optionalString(body.accountName, "Account", 120) ?? accountNameFor(document, reading.reader);
    const { existing, repeated } = await findDuplicates(book.bookKey, accountName, reading);
    return Response.json({
      ...reading,
      accountName,
      reasons: reasonsToCheck(reading),
      rows: reading.rows.map((row) => ({
        ...row,
        existing: existing.has(row.rowNumber),
        repeated: repeated.has(row.rowNumber),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
