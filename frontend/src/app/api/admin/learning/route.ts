import { randomUUID } from "node:crypto";
import { adminListLearningEntries, createLearningEntry } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError, readJson } from "@/server/http";
import { parseLearningEntry } from "@/server/notes";

/** EzPath's learning notes, most recently updated first. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const { data } = await adminListLearningEntries(adminDataConnect());
    return Response.json({ entries: data.adminLearningEntries });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    const entry = parseLearningEntry(await readJson(request));
    const id = randomUUID();
    await createLearningEntry(adminDataConnect(), { id, entityId: id, ...entry, adminId: admin.uid });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
