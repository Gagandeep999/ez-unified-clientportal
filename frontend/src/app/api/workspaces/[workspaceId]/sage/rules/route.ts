import { findVendor } from "@/lib/sageRules";
import { ApiError, jsonError, readJson } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { detailWrite, loadSageStatement, sageText } from "@/server/sage";
import { addMapperRules, saveSageDetails } from "@/server/statementDb";

const MAX_RULES = 3000;

/**
 * Staff: add texts to the mapper, or replace what a text stands for. Rows
 * nobody has touched follow the mapper by themselves; importId also fills
 * touched rows of that statement that still miss a vendor or item.
 */
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const body = await readJson(request);
    const { caller, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    if (!Array.isArray(body.rules) || body.rules.length === 0 || body.rules.length > MAX_RULES) {
      throw new ApiError(400, "invalid_field", `Add 1 to ${MAX_RULES} texts at a time.`);
    }
    // Matching ignores capitals, so texts are kept in capitals: one rule per text.
    const rules = new Map<string, { pattern: string; vendor: string; item: string }>();
    for (const raw of body.rules as Record<string, unknown>[]) {
      const pattern = sageText(raw?.pattern, "Text").toUpperCase();
      const vendor = sageText(raw?.vendor, "Vendor");
      const item = sageText(raw?.item, "Item");
      if (pattern.length < 2) throw new ApiError(400, "invalid_field", "The text needs at least 2 characters.");
      if (!vendor || !item) throw new ApiError(400, "missing_field", `${pattern} needs a vendor and an item.`);
      rules.set(pattern, { pattern, vendor, item });
    }
    const added = [...rules.values()];
    await addMapperRules(
      added.map((rule) => ({ ...rule, workspaceId, bookKey: book.bookKey, createdById: caller.uid })),
    );
    if (typeof body.importId === "string") {
      const statement = await loadSageStatement(book.bookKey, body.importId);
      if (!statement.locked) {
        const context = { workspaceId, bookKey: book.bookKey, actorId: caller.uid, now: new Date().toISOString() };
        const writes = statement.rows.flatMap((row) => {
          if (!row.saved || (row.vendor && row.item)) return [];
          const rule = findVendor(row.description, added);
          return rule ? [detailWrite(row, { vendor: rule.vendor, item: rule.item }, context)] : [];
        });
        await saveSageDetails(body.importId, writes);
      }
    }
    return Response.json({ added: added.length }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
