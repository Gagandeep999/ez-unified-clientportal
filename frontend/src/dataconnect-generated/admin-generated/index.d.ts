import { ConnectorConfig, DataConnect, OperationOptions, ExecuteOperationResponse } from 'firebase-admin/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;

export enum PlatformRole {
  PLATFORM_ADMIN = "PLATFORM_ADMIN",
  MANAGER = "MANAGER",
  CLIENT = "CLIENT",
}
export enum WorkspaceInvitationStatus {
  PENDING = "PENDING",
  ACCEPTED = "ACCEPTED",
  REVOKED = "REVOKED",
  EXPIRED = "EXPIRED",
}
export enum WorkspaceRole {
  MANAGER = "MANAGER",
  CLIENT = "CLIENT",
  WORKSPACE_ADMIN = "WORKSPACE_ADMIN",
}

export interface AcceptWorkspaceInvitationData {
  workspaceInvitation_update?: WorkspaceInvitation_Key | null;
  workspaceMembership_update?: WorkspaceMembership_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface AcceptWorkspaceInvitationVariables {
  invitationId: UUIDString;
  invitationEntityId: string;
  workspaceId: UUIDString;
  userId: string;
}

export interface AdminLearningEntry_Key {
  id: UUIDString;
  __typename?: 'AdminLearningEntry_Key';
}

export interface AdminListWorkspacesData {
  workspaces: ({
    id: UUIDString;
    name: string;
    workspaceCode: string;
    status: string;
    contactEmail?: string | null;
    contactPhone?: string | null;
    address?: string | null;
    createdAt: TimestampString;
    workspaceMemberships_on_workspace: ({
      role: WorkspaceRole;
      acceptedAt?: TimestampString | null;
      user: {
        id: string;
        email: string;
        displayName: string;
        isActive: boolean;
      } & UserProfile_Key;
    })[];
    workspaceInvitations_on_workspace: ({
      id: UUIDString;
      email: string;
      role: WorkspaceRole;
      status: WorkspaceInvitationStatus;
      expiresAt: TimestampString;
      acceptedAt?: TimestampString | null;
      createdAt: TimestampString;
    } & WorkspaceInvitation_Key)[];
  } & Workspace_Key)[];
}

export interface AuditEvent_Key {
  id: UUIDString;
  __typename?: 'AuditEvent_Key';
}

export interface AutoCategoryRule_Key {
  id: UUIDString;
  __typename?: 'AutoCategoryRule_Key';
}

export interface BootstrapPlatformAdminData {
  userProfile_upsert: UserProfile_Key;
}

export interface BootstrapPlatformAdminVariables {
  id: string;
  email: string;
  displayName: string;
}

export interface CancelWorkspaceInvitationData {
  workspaceInvitation_updateMany: number;
  workspaceMembership_update?: WorkspaceMembership_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface CancelWorkspaceInvitationVariables {
  workspaceId: UUIDString;
  workspaceEntityId: string;
  inviteEmail: string;
  userId: string;
  adminId: string;
}

export interface CategoryTemplate_Key {
  id: UUIDString;
  __typename?: 'CategoryTemplate_Key';
}

export interface ClassificationEvent_Key {
  id: UUIDString;
  __typename?: 'ClassificationEvent_Key';
}

export interface CompanyAuthorization_Key {
  id: UUIDString;
  __typename?: 'CompanyAuthorization_Key';
}

export interface CompanyCredential_Key {
  id: UUIDString;
  __typename?: 'CompanyCredential_Key';
}

export interface CompanyNote_Key {
  id: UUIDString;
  __typename?: 'CompanyNote_Key';
}

export interface CompanyRegistration_Key {
  id: UUIDString;
  __typename?: 'CompanyRegistration_Key';
}

export interface Company_Key {
  id: UUIDString;
  __typename?: 'Company_Key';
}

export interface CreateClientUserProfileData {
  userProfile_insert: UserProfile_Key;
}

export interface CreateClientUserProfileVariables {
  id: string;
  email: string;
  displayName: string;
}

export interface CreateClientWorkspaceData {
  workspace_insert: Workspace_Key;
  workspaceMembership_insert: WorkspaceMembership_Key;
  workspaceInvitation_insert: WorkspaceInvitation_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateClientWorkspaceVariables {
  workspaceId: UUIDString;
  workspaceEntityId: string;
  name: string;
  workspaceCode: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  userId: string;
  role: WorkspaceRole;
  adminId: string;
  invitationId: UUIDString;
  inviteEmail: string;
  expiresAt: TimestampString;
}

export interface DeleteUnactivatedWorkspaceData {
  auditEvent_updateMany: number;
  workspaceInvitation_deleteMany: number;
  workspaceMembership_deleteMany: number;
  workspace_delete?: Workspace_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteUnactivatedWorkspaceVariables {
  workspaceId: UUIDString;
  workspaceEntityId: string;
  adminId: string;
  metadata?: unknown | null;
}

export interface DeleteUnusedClientProfileData {
  userProfile_delete?: UserProfile_Key | null;
}

export interface DeleteUnusedClientProfileVariables {
  id: string;
}

export interface FilingRecord_Key {
  id: UUIDString;
  __typename?: 'FilingRecord_Key';
}

export interface FilingRequirement_Key {
  companyId: UUIDString;
  reportName: string;
  __typename?: 'FilingRequirement_Key';
}

export interface GetInvitationForServerData {
  workspaceInvitation?: {
    id: UUIDString;
    email: string;
    role: WorkspaceRole;
    status: WorkspaceInvitationStatus;
    expiresAt: TimestampString;
    workspace: {
      id: UUIDString;
      status: string;
    } & Workspace_Key;
    authUser?: {
      id: string;
    } & UserProfile_Key;
  } & WorkspaceInvitation_Key;
}

export interface GetInvitationForServerVariables {
  id: UUIDString;
}

export interface GetMembershipForServerData {
  workspaceMembership?: {
    role: WorkspaceRole;
    isActive: boolean;
    acceptedAt?: TimestampString | null;
  };
}

export interface GetMembershipForServerVariables {
  workspaceId: UUIDString;
  userId: string;
}

export interface GetUserProfileByEmailForServerData {
  userProfiles: ({
    id: string;
    email: string;
    displayName: string;
    platformRole: PlatformRole;
    isActive: boolean;
  } & UserProfile_Key)[];
}

export interface GetUserProfileByEmailForServerVariables {
  email: string;
}

export interface GetUserProfileForServerData {
  userProfile?: {
    id: string;
    email: string;
    displayName: string;
    platformRole: PlatformRole;
    isActive: boolean;
  } & UserProfile_Key;
}

export interface GetUserProfileForServerVariables {
  id: string;
}

export interface GetWorkspaceByCodeForServerData {
  workspaces: ({
    id: UUIDString;
  } & Workspace_Key)[];
}

export interface GetWorkspaceByCodeForServerVariables {
  workspaceCode: string;
}

export interface GetWorkspaceForServerData {
  workspace?: {
    id: UUIDString;
    name: string;
    workspaceCode: string;
    status: string;
  } & Workspace_Key;
}

export interface GetWorkspaceForServerVariables {
  id: UUIDString;
}

export interface GetWorkspaceMembersForServerData {
  workspaceMemberships: ({
    acceptedAt?: TimestampString | null;
    isActive: boolean;
    user: {
      id: string;
    } & UserProfile_Key;
  })[];
}

export interface GetWorkspaceMembersForServerVariables {
  workspaceId: UUIDString;
}

export interface ImportBatch_Key {
  id: UUIDString;
  __typename?: 'ImportBatch_Key';
}

export interface ImportDraftRow_Key {
  id: UUIDString;
  __typename?: 'ImportDraftRow_Key';
}

export interface ImportDraft_Key {
  id: UUIDString;
  __typename?: 'ImportDraft_Key';
}

export interface ListPlatformAdminsData {
  userProfiles: ({
    id: string;
    email: string;
  } & UserProfile_Key)[];
}

export interface ListUserMembershipsForServerData {
  workspaceMemberships: ({
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  })[];
}

export interface ListUserMembershipsForServerVariables {
  userId: string;
}

export interface ParserProfile_Key {
  id: UUIDString;
  __typename?: 'ParserProfile_Key';
}

export interface ReissueWorkspaceInvitationData {
  workspaceInvitation_updateMany: number;
  workspaceInvitation_insert: WorkspaceInvitation_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface ReissueWorkspaceInvitationVariables {
  workspaceId: UUIDString;
  inviteEmail: string;
  role: WorkspaceRole;
  userId: string;
  adminId: string;
  invitationId: UUIDString;
  invitationEntityId: string;
  expiresAt: TimestampString;
}

export interface ReplaceWorkspaceInvitationData {
  workspaceInvitation_updateMany: number;
  workspaceMembership_update?: WorkspaceMembership_Key | null;
  workspaceMembership_upsert: WorkspaceMembership_Key;
  workspaceInvitation_insert: WorkspaceInvitation_Key;
  workspace_update?: Workspace_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface ReplaceWorkspaceInvitationVariables {
  workspaceId: UUIDString;
  workspaceEntityId: string;
  oldEmail: string;
  oldUserId: string;
  newEmail: string;
  newUserId: string;
  role: WorkspaceRole;
  adminId: string;
  invitationId: UUIDString;
  expiresAt: TimestampString;
}

export interface ReportCatalogEntry_Key {
  code: string;
  __typename?: 'ReportCatalogEntry_Key';
}

export interface SetClientAccountActiveData {
  userProfile_update?: UserProfile_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface SetClientAccountActiveVariables {
  id: string;
  isActive: boolean;
  adminId: string;
  action: string;
}

export interface TransactionNote_Key {
  id: UUIDString;
  __typename?: 'TransactionNote_Key';
}

export interface Transaction_Key {
  id: UUIDString;
  __typename?: 'Transaction_Key';
}

export interface UserProfile_Key {
  id: string;
  __typename?: 'UserProfile_Key';
}

export interface WorkspaceCategory_Key {
  id: UUIDString;
  __typename?: 'WorkspaceCategory_Key';
}

export interface WorkspaceDocument_Key {
  id: UUIDString;
  __typename?: 'WorkspaceDocument_Key';
}

export interface WorkspaceInvitation_Key {
  id: UUIDString;
  __typename?: 'WorkspaceInvitation_Key';
}

export interface WorkspaceMembership_Key {
  workspaceId: UUIDString;
  userId: string;
  __typename?: 'WorkspaceMembership_Key';
}

export interface Workspace_Key {
  id: UUIDString;
  __typename?: 'Workspace_Key';
}

/** Generated Node Admin SDK operation action function for the 'ListPlatformAdmins' Query. Allow users to execute without passing in DataConnect. */
export function listPlatformAdmins(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<ListPlatformAdminsData>>;
/** Generated Node Admin SDK operation action function for the 'ListPlatformAdmins' Query. Allow users to pass in custom DataConnect instances. */
export function listPlatformAdmins(options?: OperationOptions): Promise<ExecuteOperationResponse<ListPlatformAdminsData>>;

/** Generated Node Admin SDK operation action function for the 'BootstrapPlatformAdmin' Mutation. Allow users to execute without passing in DataConnect. */
export function bootstrapPlatformAdmin(dc: DataConnect, vars: BootstrapPlatformAdminVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<BootstrapPlatformAdminData>>;
/** Generated Node Admin SDK operation action function for the 'BootstrapPlatformAdmin' Mutation. Allow users to pass in custom DataConnect instances. */
export function bootstrapPlatformAdmin(vars: BootstrapPlatformAdminVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<BootstrapPlatformAdminData>>;

/** Generated Node Admin SDK operation action function for the 'GetUserProfileForServer' Query. Allow users to execute without passing in DataConnect. */
export function getUserProfileForServer(dc: DataConnect, vars: GetUserProfileForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetUserProfileForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetUserProfileForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getUserProfileForServer(vars: GetUserProfileForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetUserProfileForServerData>>;

/** Generated Node Admin SDK operation action function for the 'GetUserProfileByEmailForServer' Query. Allow users to execute without passing in DataConnect. */
export function getUserProfileByEmailForServer(dc: DataConnect, vars: GetUserProfileByEmailForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetUserProfileByEmailForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetUserProfileByEmailForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getUserProfileByEmailForServer(vars: GetUserProfileByEmailForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetUserProfileByEmailForServerData>>;

/** Generated Node Admin SDK operation action function for the 'GetWorkspaceByCodeForServer' Query. Allow users to execute without passing in DataConnect. */
export function getWorkspaceByCodeForServer(dc: DataConnect, vars: GetWorkspaceByCodeForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetWorkspaceByCodeForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetWorkspaceByCodeForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getWorkspaceByCodeForServer(vars: GetWorkspaceByCodeForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetWorkspaceByCodeForServerData>>;

/** Generated Node Admin SDK operation action function for the 'GetWorkspaceForServer' Query. Allow users to execute without passing in DataConnect. */
export function getWorkspaceForServer(dc: DataConnect, vars: GetWorkspaceForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetWorkspaceForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetWorkspaceForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getWorkspaceForServer(vars: GetWorkspaceForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetWorkspaceForServerData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListWorkspaces' Query. Allow users to execute without passing in DataConnect. */
export function adminListWorkspaces(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListWorkspacesData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListWorkspaces' Query. Allow users to pass in custom DataConnect instances. */
export function adminListWorkspaces(options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListWorkspacesData>>;

/** Generated Node Admin SDK operation action function for the 'GetInvitationForServer' Query. Allow users to execute without passing in DataConnect. */
export function getInvitationForServer(dc: DataConnect, vars: GetInvitationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetInvitationForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetInvitationForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getInvitationForServer(vars: GetInvitationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetInvitationForServerData>>;

/** Generated Node Admin SDK operation action function for the 'CreateClientUserProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function createClientUserProfile(dc: DataConnect, vars: CreateClientUserProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateClientUserProfileData>>;
/** Generated Node Admin SDK operation action function for the 'CreateClientUserProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function createClientUserProfile(vars: CreateClientUserProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateClientUserProfileData>>;

/** Generated Node Admin SDK operation action function for the 'CreateClientWorkspace' Mutation. Allow users to execute without passing in DataConnect. */
export function createClientWorkspace(dc: DataConnect, vars: CreateClientWorkspaceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateClientWorkspaceData>>;
/** Generated Node Admin SDK operation action function for the 'CreateClientWorkspace' Mutation. Allow users to pass in custom DataConnect instances. */
export function createClientWorkspace(vars: CreateClientWorkspaceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateClientWorkspaceData>>;

/** Generated Node Admin SDK operation action function for the 'ReissueWorkspaceInvitation' Mutation. Allow users to execute without passing in DataConnect. */
export function reissueWorkspaceInvitation(dc: DataConnect, vars: ReissueWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ReissueWorkspaceInvitationData>>;
/** Generated Node Admin SDK operation action function for the 'ReissueWorkspaceInvitation' Mutation. Allow users to pass in custom DataConnect instances. */
export function reissueWorkspaceInvitation(vars: ReissueWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ReissueWorkspaceInvitationData>>;

/** Generated Node Admin SDK operation action function for the 'AcceptWorkspaceInvitation' Mutation. Allow users to execute without passing in DataConnect. */
export function acceptWorkspaceInvitation(dc: DataConnect, vars: AcceptWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AcceptWorkspaceInvitationData>>;
/** Generated Node Admin SDK operation action function for the 'AcceptWorkspaceInvitation' Mutation. Allow users to pass in custom DataConnect instances. */
export function acceptWorkspaceInvitation(vars: AcceptWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AcceptWorkspaceInvitationData>>;

/** Generated Node Admin SDK operation action function for the 'GetMembershipForServer' Query. Allow users to execute without passing in DataConnect. */
export function getMembershipForServer(dc: DataConnect, vars: GetMembershipForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMembershipForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetMembershipForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getMembershipForServer(vars: GetMembershipForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetMembershipForServerData>>;

/** Generated Node Admin SDK operation action function for the 'CancelWorkspaceInvitation' Mutation. Allow users to execute without passing in DataConnect. */
export function cancelWorkspaceInvitation(dc: DataConnect, vars: CancelWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CancelWorkspaceInvitationData>>;
/** Generated Node Admin SDK operation action function for the 'CancelWorkspaceInvitation' Mutation. Allow users to pass in custom DataConnect instances. */
export function cancelWorkspaceInvitation(vars: CancelWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CancelWorkspaceInvitationData>>;

/** Generated Node Admin SDK operation action function for the 'ReplaceWorkspaceInvitation' Mutation. Allow users to execute without passing in DataConnect. */
export function replaceWorkspaceInvitation(dc: DataConnect, vars: ReplaceWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ReplaceWorkspaceInvitationData>>;
/** Generated Node Admin SDK operation action function for the 'ReplaceWorkspaceInvitation' Mutation. Allow users to pass in custom DataConnect instances. */
export function replaceWorkspaceInvitation(vars: ReplaceWorkspaceInvitationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ReplaceWorkspaceInvitationData>>;

/** Generated Node Admin SDK operation action function for the 'GetWorkspaceMembersForServer' Query. Allow users to execute without passing in DataConnect. */
export function getWorkspaceMembersForServer(dc: DataConnect, vars: GetWorkspaceMembersForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetWorkspaceMembersForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetWorkspaceMembersForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getWorkspaceMembersForServer(vars: GetWorkspaceMembersForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetWorkspaceMembersForServerData>>;

/** Generated Node Admin SDK operation action function for the 'ListUserMembershipsForServer' Query. Allow users to execute without passing in DataConnect. */
export function listUserMembershipsForServer(dc: DataConnect, vars: ListUserMembershipsForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListUserMembershipsForServerData>>;
/** Generated Node Admin SDK operation action function for the 'ListUserMembershipsForServer' Query. Allow users to pass in custom DataConnect instances. */
export function listUserMembershipsForServer(vars: ListUserMembershipsForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListUserMembershipsForServerData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteUnactivatedWorkspace' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteUnactivatedWorkspace(dc: DataConnect, vars: DeleteUnactivatedWorkspaceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteUnactivatedWorkspaceData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteUnactivatedWorkspace' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteUnactivatedWorkspace(vars: DeleteUnactivatedWorkspaceVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteUnactivatedWorkspaceData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteUnusedClientProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteUnusedClientProfile(dc: DataConnect, vars: DeleteUnusedClientProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteUnusedClientProfileData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteUnusedClientProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteUnusedClientProfile(vars: DeleteUnusedClientProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteUnusedClientProfileData>>;

/** Generated Node Admin SDK operation action function for the 'SetClientAccountActive' Mutation. Allow users to execute without passing in DataConnect. */
export function setClientAccountActive(dc: DataConnect, vars: SetClientAccountActiveVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetClientAccountActiveData>>;
/** Generated Node Admin SDK operation action function for the 'SetClientAccountActive' Mutation. Allow users to pass in custom DataConnect instances. */
export function setClientAccountActive(vars: SetClientAccountActiveVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetClientAccountActiveData>>;

