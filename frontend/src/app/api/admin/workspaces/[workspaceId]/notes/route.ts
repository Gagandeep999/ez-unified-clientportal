import { randomUUID } from "node:crypto";
import { createClientNote, getWorkspaceForServer } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parseNote } from "@/server/notes";

/** Adds a note to a client (optionally about a business or person); EzPath-only unless shared. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const admin = await requireStaff(request);
    const { workspaceId } = await params;
    if (!isUuid(workspaceId)) throw new ApiError(404, "not_found", "Client not found.");
    assertWorkspace(admin, workspaceId);
    const dataConnect = adminDataConnect();
    const { data } = await getWorkspaceForServer(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Client not found.");
    const note = await parseNote(await readJson(request), workspaceId);

    const id = randomUUID();
    await createClientNote(dataConnect, {
      id,
      entityId: id,
      workspaceId,
      companyId: note.companyId,
      personId: note.personId,
      body: note.body,
      isPinned: note.isPinned,
      followUpOn: note.followUpOn,
      sharedWithClient: note.sharedWithClient,
      adminId: admin.uid,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
