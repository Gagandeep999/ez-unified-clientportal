import { adminListDocumentsToReview } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError } from "@/server/http";

/** Cross-client inbox of documents not yet filed. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const { data } = await adminListDocumentsToReview(adminDataConnect());
    return Response.json({ documents: data.workspaceDocuments });
  } catch (error) {
    return jsonError(error);
  }
}
