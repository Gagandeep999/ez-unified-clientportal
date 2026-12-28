import { clientGetWorkspaceDetail, clientListSharedNotes } from "@dataconnect/admin-generated";
import { ApiError, jsonError } from "@/server/http";
import { canSeeEntity, isClientAdministrator, requireWorkspaceAccess } from "@/server/workspaceAccess";

/**
 * Client-facing workspace detail (people, companies, registrations) with an
 * allowlisted field set. Requires an active profile and active membership.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await params;
    const { dataConnect, policy } = await requireWorkspaceAccess(request, workspaceId);

    const { data } = await clientGetWorkspaceDetail(dataConnect, { id: workspaceId });
    if (!data.workspace) throw new ApiError(404, "not_found", "Workspace not found.");
    // Limited members see only the people and businesses in their scope.
    const workspace = {
      ...data.workspace,
      people_on_workspace: data.workspace.people_on_workspace.filter((person) =>
        canSeeEntity(policy, "person", person.id),
      ),
      companies_on_workspace: data.workspace.companies_on_workspace.filter((company) =>
        canSeeEntity(policy, "company", company.id),
      ),
    };
    // Notes EzPath shared: general ones, or about someone this member may see.
    // Upload-only logins just send files.
    const { data: notesData } = await clientListSharedNotes(dataConnect, { workspaceId });
    const notes =
      policy?.access === "UPLOAD_ONLY"
        ? []
        : notesData.clientNotes.filter((note) =>
            note.company
              ? canSeeEntity(policy, "company", note.company.id)
              : note.person
                ? canSeeEntity(policy, "person", note.person.id)
                : true,
          );
    const me = policy
      ? {
          access: policy.access,
          isClientAdministrator: isClientAdministrator(policy),
          scoped: policy.scope !== null,
        }
      : { access: "FULL", isClientAdministrator: true, scoped: false };
    return Response.json({ workspace, me, notes });
  } catch (error) {
    return jsonError(error);
  }
}
