import { adminListDocumentsToReview } from "@dataconnect/admin-generated";
import { canAccessWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { isDemoWorkspace } from "@/server/demo";
import { jsonError } from "@/server/http";

/** Cross-client inbox of documents not yet filed. */
export async function GET(request: Request) {
  try {
    const staff = await requireStaff(request);
    const { data } = await adminListDocumentsToReview(adminDataConnect());
    const documents = data.workspaceDocuments.filter((document) =>
      document.workspace.status === "ACTIVE" &&
        !isDemoWorkspace(document.workspace) &&
        canAccessWorkspace(staff, document.workspace.id),
    );
    return Response.json({ documents });
  } catch (error) {
    return jsonError(error);
  }
}
