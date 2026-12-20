import { updateStatementFormat } from "@dataconnect/admin-generated";
import { validateFormat } from "@/lib/statementCsv";
import { requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUniqueViolation, isUuid, jsonError, readJson, requiredString } from "@/server/http";

/** Edit or retire (isActive false) a bank format. Past imports keep working. */
export async function PATCH(request: Request, { params }: { params: Promise<{ formatId: string }> }) {
  try {
    const staff = await requireStaff(request);
    const { formatId } = await params;
    if (!isUuid(formatId)) throw new ApiError(404, "not_found", "Format not found.");
    const body = await readJson(request);
    const name = requiredString(body.name, "Name", 120);
    const configuration = validateFormat(body.configuration);
    if (!configuration) throw new ApiError(400, "invalid_format", "Check the format’s columns and settings.");
    try {
      await updateStatementFormat(adminDataConnect(), {
        id: formatId,
        name,
        configuration,
        isActive: body.isActive !== false,
        actorId: staff.uid,
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ApiError(409, "name_taken", "A format with that name exists.");
      throw error;
    }
    return Response.json({ status: "updated" });
  } catch (error) {
    return jsonError(error);
  }
}
