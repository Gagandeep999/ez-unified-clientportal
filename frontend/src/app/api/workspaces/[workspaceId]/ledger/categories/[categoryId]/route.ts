import { deleteLedgerCategory, updateLedgerCategory } from "@dataconnect/admin-generated";
import { ApiError, jsonError, readJson } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { loadBookCategory } from "@/server/ledgerCategories";

type RouteContext = { params: Promise<{ workspaceId: string; categoryId: string }> };

/** Rename, reorder or hide (inactive) a category. EzPath staff or the client's administrator. */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, categoryId } = await params;
    const body = await readJson(request);
    const { dataConnect, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOrClientAdmin: true });
    const category = await loadBookCategory(categoryId, book);
    const name = typeof body.name === "string" ? body.name.trim() : category.name;
    if (!name || name.length > 100) throw new ApiError(400, "invalid_field", "Enter a category name.");
    await updateLedgerCategory(dataConnect, {
      id: category.id,
      name,
      isActive: body.isActive !== false,
      sortOrder: typeof body.sortOrder === "number" ? Math.floor(body.sortOrder) : 0,
    });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}

/** Deletes a category no transaction uses; otherwise hide it instead. EzPath staff or the client's administrator. */
export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const { workspaceId, categoryId } = await params;
    const url = new URL(request.url);
    const { dataConnect, book } = await requireLedgerAccess(request, workspaceId, url.searchParams.get("book"), { staffOrClientAdmin: true });
    const category = await loadBookCategory(categoryId, book);
    if (category.ledgerTransactions_on_category.length > 0) {
      throw new ApiError(409, "category_in_use", "Transactions use this category. Hide it instead.");
    }
    await deleteLedgerCategory(dataConnect, { id: category.id });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
