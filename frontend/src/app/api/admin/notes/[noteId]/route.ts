import { deleteClientNote, setClientNoteDone, updateClientNote } from "@dataconnect/admin-generated";
import { assertWorkspace, requireStaff } from "@/server/auth";
import { ApiError, jsonError, readJson } from "@/server/http";
import { loadNote, parseNote } from "@/server/notes";

type RouteContext = { params: Promise<{ noteId: string }> };

/** Edits a note. `{ isDone }` alone just marks a follow-up done or open. */
export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { noteId } = await params;
    const body = await readJson(request);
    const { dataConnect, workspaceId } = await loadNote(noteId);
    assertWorkspace(admin, workspaceId);
    if (Object.keys(body).length === 1 && "isDone" in body) {
      if (typeof body.isDone !== "boolean") throw new ApiError(400, "invalid_field", "Expected yes or no.");
      await setClientNoteDone(dataConnect, {
        id: noteId,
        entityId: noteId,
        workspaceId,
        isDone: body.isDone,
        adminId: admin.uid,
      });
    } else {
      const note = await parseNote(body, workspaceId);
      await updateClientNote(dataConnect, {
        id: noteId,
        entityId: noteId,
        workspaceId,
        ...note,
        adminId: admin.uid,
      });
    }
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const admin = await requireStaff(request);
    const { noteId } = await params;
    const { dataConnect, workspaceId } = await loadNote(noteId);
    assertWorkspace(admin, workspaceId);
    await deleteClientNote(dataConnect, {
      id: noteId,
      entityId: noteId,
      workspaceId,
      adminId: admin.uid,
    });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
