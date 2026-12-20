import { randomUUID } from "node:crypto";
import { createStatementFormat, listStatementFormats } from "@dataconnect/admin-generated";
import { validateFormat } from "@/lib/statementCsv";
import { requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUniqueViolation, jsonError, readJson, requiredString } from "@/server/http";

/** Bank CSV formats, shared by all clients. */
export async function GET(request: Request) {
  try {
    await requireStaff(request);
    const { data } = await listStatementFormats(adminDataConnect());
    return Response.json({ formats: data.statementFormats });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const staff = await requireStaff(request);
    const body = await readJson(request);
    const name = requiredString(body.name, "Name", 120);
    const configuration = validateFormat(body.configuration);
    if (!configuration) throw new ApiError(400, "invalid_format", "Check the format’s columns and settings.");
    const id = randomUUID();
    try {
      await createStatementFormat(adminDataConnect(), { id, name, configuration, actorId: staff.uid });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ApiError(409, "name_taken", "A format with that name exists.");
      throw error;
    }
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
