import { listCategorySets } from "@dataconnect/admin-generated";
import { ApiError, jsonError } from "@/server/http";
import { isClientAdministrator, requireWorkspaceAccess } from "@/server/workspaceAccess";

/**
 * EzPath's active category templates, for whoever manages this client's
 * categories: EzPath staff or the client's administrator. Read-only.
 */
export async function GET(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params;
    const { isAdmin, policy, dataConnect } = await requireWorkspaceAccess(request, workspaceId);
    if (!isAdmin && !isClientAdministrator(policy)) {
      throw new ApiError(403, "forbidden", "Only EzPath or the client’s administrator can do that.");
    }
    const { data } = await listCategorySets(dataConnect);
    const sets = data.categorySets
      .filter((set) => set.isActive)
      .map((set) => ({ id: set.id, name: set.name, items: set.items, isActive: true }));
    return Response.json({ sets });
  } catch (error) {
    return jsonError(error);
  }
}
