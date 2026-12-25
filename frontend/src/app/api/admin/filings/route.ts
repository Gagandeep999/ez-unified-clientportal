import { adminListOpenFilings } from "@dataconnect/admin-generated";
import { canAccessWorkspace, requireStaff } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { isDemoWorkspace } from "@/server/demo";
import { jsonError } from "@/server/http";

/** Every open filing across clients, soonest due first. */
export async function GET(request: Request) {
  try {
    const staff = await requireStaff(request);
    const { data } = await adminListOpenFilings(adminDataConnect());
    // Archived clients drop off Deadlines.
    const filings = data.filingObligations.filter(
      (filing) => filing.workspace.status === "ACTIVE" &&
        !isDemoWorkspace(filing.workspace) &&
        canAccessWorkspace(staff, filing.workspace.id),
    );
    return Response.json({ filings });
  } catch (error) {
    return jsonError(error);
  }
}
