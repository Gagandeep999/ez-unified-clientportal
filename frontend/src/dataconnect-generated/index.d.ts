import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, DataConnectSettings } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;
export const dataConnectSettings: DataConnectSettings;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;


export enum PlatformRole {
  PLATFORM_ADMIN = "PLATFORM_ADMIN",
  MANAGER = "MANAGER",
  CLIENT = "CLIENT",
};

export enum WorkspaceRole {
  MANAGER = "MANAGER",
  CLIENT = "CLIENT",
  WORKSPACE_ADMIN = "WORKSPACE_ADMIN",
};



export interface AdminLearningEntry_Key {
  id: UUIDString;
  __typename?: 'AdminLearningEntry_Key';
}

export interface AuditEvent_Key {
  id: UUIDString;
  __typename?: 'AuditEvent_Key';
}

export interface AutoCategoryRule_Key {
  id: UUIDString;
  __typename?: 'AutoCategoryRule_Key';
}

export interface CategorySet_Key {
  id: UUIDString;
  __typename?: 'CategorySet_Key';
}

export interface CategoryTemplate_Key {
  id: UUIDString;
  __typename?: 'CategoryTemplate_Key';
}

export interface ClassificationEvent_Key {
  id: UUIDString;
  __typename?: 'ClassificationEvent_Key';
}

export interface ClientNote_Key {
  id: UUIDString;
  __typename?: 'ClientNote_Key';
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

export interface CompanyRole_Key {
  id: UUIDString;
  __typename?: 'CompanyRole_Key';
}

export interface Company_Key {
  id: UUIDString;
  __typename?: 'Company_Key';
}

export interface ConversationMessage_Key {
  id: UUIDString;
  __typename?: 'ConversationMessage_Key';
}

export interface ConversationNotice_Key {
  conversationId: UUIDString;
  userId: string;
  __typename?: 'ConversationNotice_Key';
}

export interface ConversationRead_Key {
  conversationId: UUIDString;
  userId: string;
  __typename?: 'ConversationRead_Key';
}

export interface Conversation_Key {
  id: UUIDString;
  __typename?: 'Conversation_Key';
}

export interface Credential_Key {
  id: UUIDString;
  __typename?: 'Credential_Key';
}

export interface FilingObligation_Key {
  id: UUIDString;
  __typename?: 'FilingObligation_Key';
}

export interface FilingPeriod_Key {
  id: UUIDString;
  __typename?: 'FilingPeriod_Key';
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

export interface GetMyProfileData {
  userProfiles: ({
    id: string;
    email: string;
    displayName: string;
    platformRole: PlatformRole;
    isActive: boolean;
  } & UserProfile_Key)[];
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

export interface LedgerCategoryEvent_Key {
  id: UUIDString;
  __typename?: 'LedgerCategoryEvent_Key';
}

export interface LedgerCategory_Key {
  id: UUIDString;
  __typename?: 'LedgerCategory_Key';
}

export interface LedgerImport_Key {
  id: UUIDString;
  __typename?: 'LedgerImport_Key';
}

export interface LedgerRule_Key {
  id: UUIDString;
  __typename?: 'LedgerRule_Key';
}

export interface LedgerTransaction_Key {
  id: UUIDString;
  __typename?: 'LedgerTransaction_Key';
}

export interface ListMyWorkspacesData {
  workspaceMemberships: ({
    role: WorkspaceRole;
    workspace: {
      id: UUIDString;
      name: string;
      status: string;
    } & Workspace_Key;
  })[];
}

export interface ParserProfile_Key {
  id: UUIDString;
  __typename?: 'ParserProfile_Key';
}

export interface Person_Key {
  id: UUIDString;
  __typename?: 'Person_Key';
}

export interface ReportCatalogEntry_Key {
  code: string;
  __typename?: 'ReportCatalogEntry_Key';
}

export interface StaffAssignment_Key {
  workspaceId: UUIDString;
  userId: string;
  __typename?: 'StaffAssignment_Key';
}

export interface StatementFormat_Key {
  id: UUIDString;
  __typename?: 'StatementFormat_Key';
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

export interface WorkspaceAccessRequest_Key {
  id: UUIDString;
  __typename?: 'WorkspaceAccessRequest_Key';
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

interface GetMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyProfileData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyProfileData, undefined>;
  operationName: string;
}
export const getMyProfileRef: GetMyProfileRef;

export function getMyProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;
export function getMyProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

interface ListMyWorkspacesRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyWorkspacesData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListMyWorkspacesData, undefined>;
  operationName: string;
}
export const listMyWorkspacesRef: ListMyWorkspacesRef;

export function listMyWorkspaces(options?: ExecuteQueryOptions): QueryPromise<ListMyWorkspacesData, undefined>;
export function listMyWorkspaces(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyWorkspacesData, undefined>;

