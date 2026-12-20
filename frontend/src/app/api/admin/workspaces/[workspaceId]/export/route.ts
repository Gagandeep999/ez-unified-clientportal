import { listDocumentsForExport, recordAuditEvent } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminBucket, adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError } from "@/server/http";
import { contentDisposition } from "@/server/documents";
import { documentPath } from "@/lib/documentFolders";
import { ZipWriter } from "@/server/zip";

/**
 * Staff only: ZIP of a client's documents in EzPath's folder layout.
 * ?path=14268644CanadaInc/Documents/BankStatements downloads one folder, with
 * full paths inside (unzip into the ActiveCompanies folder to merge).
 * ?year=2026 includes organized documents for that year, under CODE_2026/;
 * with neither, everything (documents not yet organized go in _ToReview).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    assertWorkspace(admin, workspaceId);
    const searchParams = new URL(request.url).searchParams;
    const folderPath = (searchParams.get("path") ?? "")
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean);
    const yearParam = folderPath.length > 0 ? null : searchParams.get("year");
    const year = yearParam ? Number(yearParam) : null;
    if (yearParam && (!Number.isInteger(year) || year! < 1990 || year! > 2100)) {
      throw new ApiError(400, "invalid_year", "Choose a valid year.");
    }

    const dataConnect = adminDataConnect();
    const { data } = await listDocumentsForExport(dataConnect, { workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Client not found.");
    const code = data.workspace.workspaceCode;
    const inFolder = (document: (typeof data.workspaceDocuments)[number]) => {
      const parts = documentPath(document, code);
      return folderPath.every((part, index) => parts[index] === part);
    };
    const documents = data.workspaceDocuments.filter((document) =>
      folderPath.length > 0
        ? inFolder(document)
        : year === null
          ? true
          : document.state === "FILED" && document.periodYear === year,
    );
    if (documents.length === 0) {
      throw new ApiError(
        404,
        "no_documents",
        folderPath.length > 0
          ? "This folder is empty."
          : year
            ? `No organized documents for ${year}.`
            : "No documents yet.",
      );
    }

    await recordAuditEvent(dataConnect, {
      actorId: admin.uid,
      workspaceId,
      action: "document.export",
      entityType: "Workspace",
      entityId: workspaceId,
    });

    // A folder download keeps full paths so it can be unzipped over the local
    // client folders; a year/all download is wrapped in CODE_<year>/.
    const root = folderPath.length > 0 ? null : `${code}_${year ?? "All"}`;
    const zipName = folderPath.length > 0 ? folderPath[folderPath.length - 1] : `${code}_${year ?? "All"}`;
    const bucket = adminBucket();
    const usedPaths = new Set<string>();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const zip = new ZipWriter((chunk) => controller.enqueue(chunk));
        try {
          for (const document of documents) {
            const parts = documentPath(document, code);
            const prefix = root ? [root] : [];
            let path = [...prefix, ...parts].join("/");
            // Avoid duplicate names in the same folder.
            for (let copy = 2; usedPaths.has(path.toLowerCase()); copy += 1) {
              const name = parts[parts.length - 1];
              const dot = name.lastIndexOf(".");
              const renamed = dot > 0 ? `${name.slice(0, dot)} (${copy})${name.slice(dot)}` : `${name} (${copy})`;
              path = [...prefix, ...parts.slice(0, -1), renamed].join("/");
            }
            usedPaths.add(path.toLowerCase());
            const [contents] = await bucket
              .file(document.storagePath)
              .download()
              .catch(() => [null] as const);
            if (contents) {
              zip.addFile(path, new Uint8Array(contents));
            }
          }
          zip.finish();
          controller.close();
        } catch (error) {
          console.error("ZIP export failed", error instanceof Error ? error.message : "");
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": contentDisposition(`${zipName}.zip`, false),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
