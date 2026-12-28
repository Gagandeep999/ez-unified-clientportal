import { getCategorySet, getLedgerBook } from "@dataconnect/admin-generated";
import { createLedgerCategories } from "@/server/ledgerWrites";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { requireLedgerAccess, yearRange } from "@/server/ledger";

/**
 * Adds categories to a book: one by name ({ name }), or copies a template
 * set ({ setId }, EzPath only). Names already in the book are skipped.
 * EzPath staff and the client's administrator may add.
 */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { dataConnect, book, isAdmin } = await requireLedgerAccess(request, workspaceId, body.book, {
      staffOrClientAdmin: true,
    });

    let names: string[];
    if (typeof body.setId === "string") {
      // Templates are the firm's own lists.
      if (!isAdmin) throw new ApiError(403, "forbidden", "Only EzPath can copy a template.");
      if (!isUuid(body.setId)) throw new ApiError(400, "invalid_field", "Choose a template.");
      const { data } = await getCategorySet(dataConnect, { id: body.setId });
      if (!data.categorySet) throw new ApiError(404, "not_found", "Template not found.");
      names = data.categorySet.items;
    } else {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 100) throw new ApiError(400, "invalid_field", "Enter a category name (up to 100 characters).");
      names = [name];
    }

    const { from, to } = yearRange(null);
    const { data: existingData } = await getLedgerBook(dataConnect, { bookKey: book.bookKey, from, to });
    const existing = new Set(existingData.ledgerCategories.map((category) => category.name.toLowerCase()));
    const start = existingData.ledgerCategories.length;
    const toAdd = [...new Set(names.map((name) => name.trim()).filter(Boolean))].filter(
      (name) => !existing.has(name.toLowerCase()),
    );
    if (toAdd.length > 0) {
      await createLedgerCategories(
        toAdd.map((name, index) => ({
          workspaceId,
          companyId: book.companyId,
          personId: book.personId,
          bookKey: book.bookKey,
          name,
          sortOrder: start + index,
        })),
      );
    }
    return Response.json({ added: toAdd.length }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
