import { ConnectorConfig, DataConnect, OperationOptions, ExecuteOperationResponse } from 'firebase-admin/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;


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

export interface BootstrapPlatformAdminData {
  userProfile_upsert: UserProfile_Key;
}

export interface BootstrapPlatformAdminVariables {
  id: string;
  email: string;
  displayName: string;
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

export interface FilingRecord_Key {
  id: UUIDString;
  __typename?: 'FilingRecord_Key';
}

export interface FilingRequirement_Key {
  companyId: UUIDString;
  reportName: string;
  __typename?: 'FilingRequirement_Key';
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

export interface ParserProfile_Key {
  id: UUIDString;
  __typename?: 'ParserProfile_Key';
}

export interface ReportCatalogEntry_Key {
  code: string;
  __typename?: 'ReportCatalogEntry_Key';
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

