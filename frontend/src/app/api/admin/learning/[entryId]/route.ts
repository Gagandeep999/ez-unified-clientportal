import {
  deleteLearningEntry,
  getLearningEntryForServer,
  updateLearningEntry,
} from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUuid, jsonError, readJson } from "@/server/http";
import { parseLearningEntry } from "@/server/notes";

type RouteContext = { params: Promise<{ entryId: string }> };

async function loadEntry(id: string) {
  if (!isUuid(id)) throw new ApiError(404, "not_found", "Note not found.");
  const dataConnect = adminDataConnect();
  const { data } = await getLearningEntryForServer(dataConnect, { id });
  if (!data.adminLearningEntry) throw new ApiError(404, "not_found", "Note not found.");
  return dataConnect;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { entryId } = await params;
    const entry = parseLearningEntry(await readJson(request));
    const dataConnect = await loadEntry(entryId);
    await updateLearningEntry(dataConnect, { id: entryId, entityId: entryId, ...entry, adminId: admin.uid });
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const admin = await requirePlatformAdmin(request);
    const { entryId } = await params;
    const dataConnect = await loadEntry(entryId);
    await deleteLearningEntry(dataConnect, { id: entryId, entityId: entryId, adminId: admin.uid });
    return Response.json({ status: "deleted" });
  } catch (error) {
    return jsonError(error);
  }
}
