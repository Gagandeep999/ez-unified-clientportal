import { getConversationEmailsSetting, setConversationEmails } from "@dataconnect/admin-generated";
import { requireVerifiedUser } from "@/server/auth";
import { adminDataConnect } from "@/server/firebaseAdmin";
import { ApiError, jsonError, readJson } from "@/server/http";

/** The caller's own "email me about new messages" setting (My info). */
export async function GET(request: Request) {
  try {
    const caller = await requireVerifiedUser(request);
    const { data } = await getConversationEmailsSetting(adminDataConnect(), { userId: caller.uid });
    return Response.json({ conversationEmails: data.userProfile?.conversationEmails ?? true });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const caller = await requireVerifiedUser(request);
    const body = await readJson(request);
    if (typeof body.conversationEmails !== "boolean") {
      throw new ApiError(400, "invalid_field", "Choose on or off.");
    }
    const dataConnect = adminDataConnect();
    const { data } = await getConversationEmailsSetting(dataConnect, { userId: caller.uid });
    if (!data.userProfile) throw new ApiError(404, "not_found", "Your profile wasn’t found.");
    await setConversationEmails(dataConnect, { userId: caller.uid, enabled: body.conversationEmails });
    return Response.json({ conversationEmails: body.conversationEmails });
  } catch (error) {
    return jsonError(error);
  }
}
