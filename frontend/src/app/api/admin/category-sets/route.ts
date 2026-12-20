import { randomUUID } from "node:crypto";
import { listCategorySets, upsertCategorySet } from "@dataconnect/admin-generated";
import { requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, isUniqueViolation, isUuid, jsonError, optionalString, readJson, requiredString } from "@/server/http";

/** Category templates copied into businesses and people. */
export async function GET(request: Request) {
  try {
    await requireStaff(request);
    const { data } = await listCategorySets(adminDataConnect());
    return Response.json({ sets: data.categorySets });
  } catch (error) {
    return jsonError(error);
  }
}

/** Create ({ name, items }) or update ({ id, ... }) a template. Admins only. */
export async function POST(request: Request) {
  try {
    const staff = await requireStaff(request);
    if (!staff.isAdmin) throw new ApiError(403, "forbidden", "Only administrators can change templates.");
    const body = await readJson(request);
    const id = typeof body.id === "string" && isUuid(body.id) ? body.id : randomUUID();
    const name = requiredString(body.name, "Name", 120);
    if (!Array.isArray(body.items) || body.items.some((item) => typeof item !== "string")) {
      throw new ApiError(400, "invalid_field", "List one category per line.");
    }
    const items = [...new Set((body.items as string[]).map((item) => item.trim()).filter(Boolean))];
    if (items.length === 0 || items.length > 300 || items.some((item) => item.length > 100)) {
      throw new ApiError(400, "invalid_field", "Add 1 to 300 categories, each up to 100 characters.");
    }
    try {
      await upsertCategorySet(adminDataConnect(), {
        id,
        name,
        description: optionalString(body.description, "Description", 300),
        items,
        isActive: body.isActive !== false,
        actorId: staff.uid,
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ApiError(409, "name_taken", "A template with that name exists.");
      throw error;
    }
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
