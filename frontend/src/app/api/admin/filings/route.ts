import { adminListOpenFilings } from "@dataconnect/admin-generated";
import { requirePlatformAdmin } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { jsonError } from "@/server/http";

/** Every open filing across clients, soonest due first. */
export async function GET(request: Request) {
  try {
    await requirePlatformAdmin(request);
    const { data } = await adminListOpenFilings(adminDataConnect());
    return Response.json({ filings: data.filingObligations });
  } catch (error) {
    return jsonError(error);
  }
}
