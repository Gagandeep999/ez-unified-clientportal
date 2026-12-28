import { randomUUID } from "node:crypto";
import { createLedgerRule, getLedgerBook } from "@dataconnect/admin-generated";
import { categorizeLedgerTransactions } from "@/server/ledgerWrites";
import { ApiError, jsonError, readJson } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { loadBookCategory } from "@/server/ledgerCategories";

/**
 * "Description contains <pattern>" → category, used on future imports.
 * applyNow also categorizes this year's uncategorized matches.
 */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { caller, dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOrClientAdmin: true });
    const pattern = typeof body.pattern === "string" ? body.pattern.trim() : "";
    if (pattern.length < 3 || pattern.length > 100) {
      throw new ApiError(400, "invalid_field", "Enter 3 to 100 characters of the description.");
    }
    const category = await loadBookCategory(body.categoryId, book);
    await createLedgerRule(dataConnect, {
      id: randomUUID(),
      workspaceId,
      companyId: book.companyId,
      personId: book.personId,
      bookKey: book.bookKey,
      pattern,
      categoryId: category.id,
      actorId: caller.uid,
    });

    let applied = 0;
    if (body.applyNow === true) {
      const year = Number(body.year) || new Date().getFullYear();
      const { data } = await getLedgerBook(dataConnect, { bookKey: book.bookKey, from: `${year}-01-01`, to: `${year}-12-31` });
      const matches = data.ledgerTransactions.filter(
        (row) => !row.category && row.description.toLowerCase().includes(pattern.toLowerCase()),
      );
      if (matches.length > 0) {
        await categorizeLedgerTransactions({
          ids: matches.map((row) => row.id),
          categoryId: category.id,
          actorId: caller.uid,
          events: matches.map((row) => ({
            transactionId: row.id,
            workspaceId,
            actorId: caller.uid,
            newCategoryId: category.id,
          })),
        });
      }
      applied = matches.length;
    }
    return Response.json({ applied }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
