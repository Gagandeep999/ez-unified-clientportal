import { randomUUID } from "node:crypto";
import { adminBucket } from "@/server/firebaseAdmin";
import { jsonError, readJson } from "@/server/http";
import { requireLedgerAccess } from "@/server/ledger";
import { assertUnlocked, detailWrite, loadSageStatement, prepareImp } from "@/server/sage";
import { createSageFile } from "@/server/statementDb";

/** Staff: create the IMP file of a statement. Replaces an earlier one. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; importId: string }> },
) {
  try {
    const { workspaceId, importId } = await params;
    const body = await readJson(request);
    const { caller, book } = await requireLedgerAccess(request, workspaceId, body.book, { staffOnly: true });
    const statement = await loadSageStatement(book.bookKey, importId);
    assertUnlocked(statement);
    const { text, invoiceNumbers, totals, ...file } = await prepareImp(book.bookKey, statement);
    const id = randomUUID();
    // Kept apart from client documents: no client route ever reads this folder.
    const storagePath = `workspaces/${workspaceId}/sage/${id}`;
    const object = adminBucket().file(storagePath);
    await object.save(Buffer.from(text, "utf8"), { contentType: "application/octet-stream", resumable: false });
    const context = { workspaceId, bookKey: book.bookKey, actorId: caller.uid, now: new Date().toISOString() };
    try {
      await createSageFile({
        id,
        entityId: id,
        workspaceId,
        bookKey: book.bookKey,
        importId,
        accountName: statement.ledgerImport.accountName,
        storagePath,
        ...file,
        // Every row is saved as it was in the file, so later mapper changes don't alter it.
        details: statement.rows.map((row) => ({
          ...detailWrite(row, {}, context),
          invoiceNumber: invoiceNumbers.get(row.id) ?? null,
          sageFileId: invoiceNumbers.has(row.id) ? id : null,
        })),
        actorId: caller.uid,
        metadata: { fileName: file.fileName, purchases: file.purchaseCount, sales: file.saleCount, ...totalsText(totals) },
      });
    } catch (error) {
      await object.delete({ ignoreNotFound: true }).catch(() => undefined);
      throw error;
    }
    return Response.json({ id, fileName: file.fileName }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

function totalsText(totals: { purchases: string; sales: string }) {
  return { purchaseTotal: totals.purchases, saleTotal: totals.sales };
}
