import "server-only";

import {
  DocumentVisibility,
  getCompanyForServer,
  getPersonForServer,
} from "@dataconnect/admin-generated";
import type { DocumentLabels } from "./documents";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid } from "./http";
import { sameId } from "./records";

/** Ensures the chosen person/company belongs to the document's workspace. */
export async function assertLabelsInWorkspace(labels: DocumentLabels, workspaceId: string) {
  const dataConnect = adminDataConnect();
  if (labels.personId) {
    if (!isUuid(labels.personId)) throw new ApiError(400, "invalid_field", "Unknown person.");
    const { data } = await getPersonForServer(dataConnect, { id: labels.personId });
    if (!data.person || !sameId(data.person.workspace.id, workspaceId)) {
      throw new ApiError(400, "invalid_field", "That person isn’t part of this client.");
    }
  }
  if (labels.companyId) {
    if (!isUuid(labels.companyId)) throw new ApiError(400, "invalid_field", "Unknown business.");
    const { data } = await getCompanyForServer(dataConnect, { id: labels.companyId });
    if (!data.company || !sameId(data.company.workspace.id, workspaceId)) {
      throw new ApiError(400, "invalid_field", "That business isn’t part of this client.");
    }
  }
}

export function visibilityEnum(labels: DocumentLabels) {
  return labels.visibility === "INTERNAL"
    ? DocumentVisibility.INTERNAL
    : DocumentVisibility.CLIENT_VISIBLE;
}
