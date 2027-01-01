import { jsonError } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { getSageBook } from "@/server/statementDb";

/** Staff: statements of a book, its mapper and its IMP files. */
export async function GET(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const { book, profile } = await requireLedgerAccess(request, workspaceId, new URL(request.url).searchParams.get("book"), {
      staffOnly: true,
    });
    const data = await getSageBook(book.bookKey);
    return Response.json({
      statements: data.ledgerImports.map((row) => ({
        ...row,
        file: data.sageFiles.find((file) => file.ledgerImport.id === row.id && !file.replacedAt) ?? null,
      })),
      rules: data.sageMapperRules,
      canUnlock: profile.platformRole === "PLATFORM_ADMIN",
    });
  } catch (error) {
    return jsonError(error);
  }
}
