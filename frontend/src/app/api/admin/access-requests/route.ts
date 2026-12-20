import { adminListPendingAccessRequests } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError } from "@/server/http";

/** Access requests from client administrators waiting for EzPath. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const { data } = await adminListPendingAccessRequests(adminDataConnect());
    return Response.json({ requests: data.workspaceAccessRequests });
  } catch (error) {
    return jsonError(error);
  }
}
