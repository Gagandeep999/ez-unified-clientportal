import { ConnectorConfig, DataConnect, OperationOptions, ExecuteOperationResponse } from 'firebase-admin/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;

export enum AccessRequestStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  DECLINED = "DECLINED",
  CANCELLED = "CANCELLED",
}
export enum BusinessType {
  CORPORATION = "CORPORATION",
  SOLE_PROPRIETORSHIP = "SOLE_PROPRIETORSHIP",
  PARTNERSHIP = "PARTNERSHIP",
  RENTAL_PROPERTY = "RENTAL_PROPERTY",
}
export enum CompanyRoleType {
  SHAREHOLDER = "SHAREHOLDER",
  DIRECTOR = "DIRECTOR",
  OFFICER = "OFFICER",
  SIGNING_AUTHORITY = "SIGNING_AUTHORITY",
  PARTNER = "PARTNER",
}
export enum ConversationMessageKind {
  MESSAGE = "MESSAGE",
  INTERNAL_NOTE = "INTERNAL_NOTE",
}
export enum ConversationStatus {
  OPEN = "OPEN",
  WAITING_ON_CLIENT = "WAITING_ON_CLIENT",
  CLOSED = "CLOSED",
}
export enum DocumentCategory {
  BANK_STATEMENT = "BANK_STATEMENT",
  GST_QST_RETURN = "GST_QST_RETURN",
  ANNUAL_RETURN = "ANNUAL_RETURN",
  CORPORATE_TAX = "CORPORATE_TAX",
  FINANCIAL_STATEMENT = "FINANCIAL_STATEMENT",
  INVOICE_RECEIPT = "INVOICE_RECEIPT",
  SALES_RECEIPT = "SALES_RECEIPT",
  EXPENSE_RECEIPT = "EXPENSE_RECEIPT",
  PAYROLL = "PAYROLL",
  LEGAL_REGISTRATION = "LEGAL_REGISTRATION",
  CONTRACT = "CONTRACT",
  TAX_SLIP = "TAX_SLIP",
  RECEIPT_DEDUCTION = "RECEIPT_DEDUCTION",
  NOTICE_OF_ASSESSMENT = "NOTICE_OF_ASSESSMENT",
  RETURN_SUMMARY = "RETURN_SUMMARY",
  PERSONAL_DOCUMENT = "PERSONAL_DOCUMENT",
  GOVERNMENT_NOTICE = "GOVERNMENT_NOTICE",
  SIGNED_DOCUMENT = "SIGNED_DOCUMENT",
  OTHER = "OTHER",
}
export enum DocumentState {
  TO_REVIEW = "TO_REVIEW",
  FILED = "FILED",
}
export enum DocumentVisibility {
  CLIENT_VISIBLE = "CLIENT_VISIBLE",
  INTERNAL = "INTERNAL",
}
export enum FilingFrequency {
  MONTHLY = "MONTHLY",
  QUARTERLY = "QUARTERLY",
  ANNUAL = "ANNUAL",
  ONE_TIME = "ONE_TIME",
}
export enum FilingOutcome {
  FILED = "FILED",
  NIL_RETURN = "NIL_RETURN",
  NOT_REQUIRED = "NOT_REQUIRED",
}
export enum FilingWorkStatus {
  NOT_STARTED = "NOT_STARTED",
  WAITING_ON_CLIENT = "WAITING_ON_CLIENT",
  IN_PROGRESS = "IN_PROGRESS",
  READY_TO_FILE = "READY_TO_FILE",
}
export enum MemberAccess {
  FULL = "FULL",
  VIEW_UPLOAD = "VIEW_UPLOAD",
  UPLOAD_ONLY = "UPLOAD_ONLY",
}
export enum PersonRelationship {
  PRIMARY = "PRIMARY",
  SPOUSE = "SPOUSE",
  DEPENDANT = "DEPENDANT",
  OTHER = "OTHER",
}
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

export interface AddConversationInternalNoteData {
  conversationMessage_insert: ConversationMessage_Key;
  conversationRead_upsert: ConversationRead_Key;
}

export interface AddConversationInternalNoteVariables {
  conversationId: UUIDString;
  workspaceId: UUIDString;
  body: string;
  actorId: string;
}

export interface AddConversationMessageData {
  conversationMessage_insert: ConversationMessage_Key;
  conversation_update?: Conversation_Key | null;
  conversationRead_upsert: ConversationRead_Key;
}

export interface AddConversationMessageVariables {
  conversationId: UUIDString;
  workspaceId: UUIDString;
  body: string;
  status: ConversationStatus;
  actorId: string;
}

export interface AddStaffAssignmentData {
  staffAssignment_upsert: StaffAssignment_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface AddStaffAssignmentVariables {
  workspaceId: UUIDString;
  userId: string;
  adminId: string;
}

export interface AdminGetAuditSubjectsData {
  ledgerImports: ({
    id: UUIDString;
    fileName?: string | null;
    accountName: string;
    rowCount: number;
  } & LedgerImport_Key)[];
  workspaceDocuments: ({
    id: UUIDString;
    displayFilename: string;
  } & WorkspaceDocument_Key)[];
}

export interface AdminGetAuditSubjectsVariables {
  importIds: UUIDString[];
  documentIds: UUIDString[];
}

export interface AdminGetWorkspaceDetailData {
  workspace?: {
    id: UUIDString;
    name: string;
    workspaceCode: string;
    status: string;
    contactEmail?: string | null;
    contactPhone?: string | null;
    address?: string | null;
    createdAt: TimestampString;
    workspaceInvitations_on_workspace: ({
      id: UUIDString;
      email: string;
      status: WorkspaceInvitationStatus;
      expiresAt: TimestampString;
      createdAt: TimestampString;
    } & WorkspaceInvitation_Key)[];
    people_on_workspace: ({
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
      relationship: PersonRelationship;
      contactEmail?: string | null;
      contactPhone?: string | null;
      isActive: boolean;
      sinLast3?: string | null;
      hasDateOfBirth: boolean;
      filesPersonalTaxes: boolean;
      filingObligations_on_person: ({
        id: UUIDString;
        reportCode: string;
        reportName: string;
        authority?: string | null;
        frequency: FilingFrequency;
        nextPeriodEnd: DateString;
        nextDueDate: DateString;
        status: FilingWorkStatus;
        isActive: boolean;
        notes?: string | null;
        filingPeriods_on_obligation: ({
          id: UUIDString;
          periodEnd: DateString;
          dueDate: DateString;
          outcome: FilingOutcome;
          filedAt: DateString;
          confirmationNumber?: string | null;
          notes?: string | null;
        } & FilingPeriod_Key)[];
      } & FilingObligation_Key)[];
    } & Person_Key)[];
    companies_on_workspace: ({
      id: UUIDString;
      name: string;
      corporationNumber?: string | null;
      status: string;
      fiscalYearEndMonth: number;
      businessType: BusinessType;
      localFolderName?: string | null;
      owner?: {
        id: UUIDString;
      } & Person_Key;
      industry?: string | null;
      contactEmail?: string | null;
      contactPhone?: string | null;
      address?: string | null;
      createdAt: TimestampString;
      companyRegistrations_on_company: ({
        id: UUIDString;
        authority: string;
        registrationType: string;
        jurisdiction?: string | null;
        registrationNumber?: string | null;
        status?: string | null;
        registeredAt?: DateString | null;
        expiresAt?: DateString | null;
        notes?: string | null;
      } & CompanyRegistration_Key)[];
      companyRoles_on_company: ({
        id: UUIDString;
        role: CompanyRoleType;
        title?: string | null;
        ownershipPercent?: number | null;
        startDate?: DateString | null;
        endDate?: DateString | null;
        notes?: string | null;
        person: {
          id: UUIDString;
        } & Person_Key;
      } & CompanyRole_Key)[];
      companyAuthorizations_on_company: ({
        id: UUIDString;
        authorityName: string;
        registryType: string;
        isAuthorized: boolean;
        status?: string | null;
        notes?: string | null;
      } & CompanyAuthorization_Key)[];
      filingObligations_on_company: ({
        id: UUIDString;
        reportCode: string;
        reportName: string;
        authority?: string | null;
        frequency: FilingFrequency;
        nextPeriodEnd: DateString;
        nextDueDate: DateString;
        status: FilingWorkStatus;
        isActive: boolean;
        notes?: string | null;
        filingPeriods_on_obligation: ({
          id: UUIDString;
          periodEnd: DateString;
          dueDate: DateString;
          outcome: FilingOutcome;
          filedAt: DateString;
          confirmationNumber?: string | null;
          notes?: string | null;
        } & FilingPeriod_Key)[];
      } & FilingObligation_Key)[];
    } & Company_Key)[];
    credentials_on_workspace: ({
      id: UUIDString;
      label: string;
      agency?: string | null;
      notes?: string | null;
      isActive: boolean;
      lastRevealedAt?: TimestampString | null;
      updatedAt: TimestampString;
      company?: {
        id: UUIDString;
      } & Company_Key;
      person?: {
        id: UUIDString;
      } & Person_Key;
    } & Credential_Key)[];
    clientNotes_on_workspace: ({
      id: UUIDString;
      body: string;
      isPinned: boolean;
      followUpOn?: DateString | null;
      isDone: boolean;
      sharedWithClient: boolean;
      createdAt: TimestampString;
      updatedAt: TimestampString;
      company?: {
        id: UUIDString;
      } & Company_Key;
      person?: {
        id: UUIDString;
      } & Person_Key;
      author: {
        id: string;
        email: string;
        displayName: string;
      } & UserProfile_Key;
    } & ClientNote_Key)[];
    workspaceMemberships_on_workspace: ({
      role: WorkspaceRole;
      isActive: boolean;
      acceptedAt?: TimestampString | null;
      access: MemberAccess;
      scope?: string[] | null;
      user: {
        id: string;
        email: string;
        displayName: string;
        isActive: boolean;
      } & UserProfile_Key;
    })[];
    staffAssignments_on_workspace: ({
      user: {
        id: string;
        email: string;
        displayName: string;
        isActive: boolean;
      } & UserProfile_Key;
    })[];
    workspaceAccessRequests_on_workspace: ({
      id: UUIDString;
      email: string;
      displayName?: string | null;
      access: MemberAccess;
      scope?: string[] | null;
      message?: string | null;
      status: AccessRequestStatus;
      decisionNote?: string | null;
      createdAt: TimestampString;
      requestedBy: {
        email: string;
      };
    } & WorkspaceAccessRequest_Key)[];
  } & Workspace_Key;
}

export interface AdminGetWorkspaceDetailVariables {
  id: UUIDString;
}

export interface AdminInviteMemberData {
  workspaceMembership_upsert: WorkspaceMembership_Key;
  workspaceInvitation_updateMany: number;
  workspaceInvitation_insert: WorkspaceInvitation_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface AdminInviteMemberVariables {
  workspaceId: UUIDString;
  workspaceEntityId: string;
  userId: string;
  email: string;
  role: WorkspaceRole;
  access: MemberAccess;
  scope?: string[] | null;
  invitationId: UUIDString;
  expiresAt: TimestampString;
  adminId: string;
}

export interface AdminLearningEntry_Key {
  id: UUIDString;
  __typename?: 'AdminLearningEntry_Key';
}

export interface AdminListAuditEventsData {
  auditEvents: ({
    id: UUIDString;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: unknown | null;
    createdAt: TimestampString;
    actor?: {
      id: string;
      email: string;
      displayName: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
    workspace?: {
      id: UUIDString;
      name: string;
      workspaceCode: string;
    } & Workspace_Key;
  } & AuditEvent_Key)[];
}

export interface AdminListAuditEventsVariables {
  limit?: number | null;
}

export interface AdminListConversationMessagesData {
  conversationMessages: ({
    id: UUIDString;
    kind: ConversationMessageKind;
    body: string;
    createdAt: TimestampString;
    author: {
      id: string;
      displayName: string;
      email: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
  } & ConversationMessage_Key)[];
}

export interface AdminListConversationMessagesVariables {
  conversationId: UUIDString;
}

export interface AdminListDocumentsToReviewData {
  workspaceDocuments: ({
    id: UUIDString;
    displayFilename: string;
    contentType: string;
    sizeBytes: number;
    createdAt: TimestampString;
    visibility: DocumentVisibility;
    suggestedCategory?: DocumentCategory | null;
    suggestedYear?: number | null;
    workspace: {
      id: UUIDString;
      name: string;
      workspaceCode: string;
      status: string;
    } & Workspace_Key;
    uploadedBy: {
      id: string;
      email: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
    company?: {
      id: UUIDString;
      name: string;
    } & Company_Key;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
  } & WorkspaceDocument_Key)[];
}

export interface AdminListInboxConversationsData {
  conversations: ({
    id: UUIDString;
    subject: string;
    status: ConversationStatus;
    lastMessageAt: TimestampString;
    workspace: {
      id: UUIDString;
      name: string;
      workspaceCode: string;
      status: string;
    } & Workspace_Key;
    company?: {
      id: UUIDString;
      name: string;
    } & Company_Key;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
    lastMessageBy?: {
      id: string;
      displayName: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
    conversationReads_on_conversation: ({
      lastReadAt: TimestampString;
    })[];
  } & Conversation_Key)[];
}

export interface AdminListInboxConversationsVariables {
  userId: string;
}

export interface AdminListLearningEntriesData {
  adminLearningEntries: ({
    id: UUIDString;
    title?: string | null;
    topic?: string | null;
    body: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    author: {
      id: string;
      email: string;
      displayName: string;
    } & UserProfile_Key;
  } & AdminLearningEntry_Key)[];
}

export interface AdminListOpenFilingsData {
  filingObligations: ({
    id: UUIDString;
    reportCode: string;
    reportName: string;
    authority?: string | null;
    frequency: FilingFrequency;
    nextPeriodEnd: DateString;
    nextDueDate: DateString;
    status: FilingWorkStatus;
    notes?: string | null;
    workspace: {
      id: UUIDString;
      name: string;
      workspaceCode: string;
      status: string;
    } & Workspace_Key;
    company?: {
      id: UUIDString;
      name: string;
      fiscalYearEndMonth: number;
    } & Company_Key;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
  } & FilingObligation_Key)[];
}

export interface AdminListOpenFollowUpsData {
  clientNotes: ({
    id: UUIDString;
    body: string;
    followUpOn?: DateString | null;
    workspace: {
      id: UUIDString;
      name: string;
      workspaceCode: string;
      status: string;
    } & Workspace_Key;
    company?: {
      id: UUIDString;
      name: string;
    } & Company_Key;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
  } & ClientNote_Key)[];
}

export interface AdminListPendingAccessRequestsData {
  workspaceAccessRequests: ({
    id: UUIDString;
    email: string;
    displayName?: string | null;
    access: MemberAccess;
    scope?: string[] | null;
    message?: string | null;
    createdAt: TimestampString;
    workspace: {
      id: UUIDString;
      name: string;
      workspaceCode: string;
      people_on_workspace: ({
        id: UUIDString;
        firstName: string;
        lastName: string;
        preferredName?: string | null;
      } & Person_Key)[];
      companies_on_workspace: ({
        id: UUIDString;
        name: string;
      } & Company_Key)[];
    } & Workspace_Key;
    requestedBy: {
      email: string;
      displayName: string;
    };
  } & WorkspaceAccessRequest_Key)[];
}

export interface AdminListWorkspaceAuditEventsData {
  auditEvents: ({
    id: UUIDString;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: unknown | null;
    createdAt: TimestampString;
    actor?: {
      id: string;
      email: string;
      displayName: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
    workspace?: {
      id: UUIDString;
      name: string;
      workspaceCode: string;
    } & Workspace_Key;
  } & AuditEvent_Key)[];
}

export interface AdminListWorkspaceAuditEventsVariables {
  workspaceId: UUIDString;
  limit?: number | null;
}

export interface AdminListWorkspaceDocumentsData {
  workspaceDocuments: ({
    id: UUIDString;
    displayFilename: string;
    contentType: string;
    sizeBytes: number;
    createdAt: TimestampString;
    state: DocumentState;
    visibility: DocumentVisibility;
    category?: DocumentCategory | null;
    periodYear?: number | null;
    periodMonth?: number | null;
    periodQuarter?: number | null;
    detail?: string | null;
    suggestedCategory?: DocumentCategory | null;
    suggestedYear?: number | null;
    reviewedAt?: TimestampString | null;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
    company?: {
      id: UUIDString;
      name: string;
      fiscalYearEndMonth: number;
      businessType: BusinessType;
      localFolderName?: string | null;
    } & Company_Key;
    uploadedBy: {
      id: string;
      email: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
  } & WorkspaceDocument_Key)[];
}

export interface AdminListWorkspaceDocumentsVariables {
  workspaceId: UUIDString;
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
    people_on_workspace: ({
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    })[];
    companies_on_workspace: ({
      name: string;
      corporationNumber?: string | null;
    })[];
    staffAssignments_on_workspace: ({
      user: {
        id: string;
        displayName: string;
      } & UserProfile_Key;
    })[];
  } & Workspace_Key)[];
}

export interface ApproveAccessRequestData {
  workspaceMembership_upsert: WorkspaceMembership_Key;
  workspaceInvitation_updateMany: number;
  workspaceInvitation_insert: WorkspaceInvitation_Key;
  workspaceAccessRequest_update?: WorkspaceAccessRequest_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface ApproveAccessRequestVariables {
  requestId: UUIDString;
  requestEntityId: string;
  workspaceId: UUIDString;
  userId: string;
  email: string;
  access: MemberAccess;
  scope?: string[] | null;
  invitationId: UUIDString;
  expiresAt: TimestampString;
  adminId: string;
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

export interface ClientGetWorkspaceDetailData {
  workspace?: {
    id: UUIDString;
    name: string;
    status: string;
    contactEmail?: string | null;
    contactPhone?: string | null;
    address?: string | null;
    people_on_workspace: ({
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
      relationship: PersonRelationship;
      filesPersonalTaxes: boolean;
      filingObligations_on_person: ({
        id: UUIDString;
        reportCode: string;
        reportName: string;
        authority?: string | null;
        frequency: FilingFrequency;
        nextPeriodEnd: DateString;
        nextDueDate: DateString;
        status: FilingWorkStatus;
        filingPeriods_on_obligation: ({
          id: UUIDString;
          periodEnd: DateString;
          dueDate: DateString;
          outcome: FilingOutcome;
          filedAt: DateString;
        } & FilingPeriod_Key)[];
      } & FilingObligation_Key)[];
    } & Person_Key)[];
    companies_on_workspace: ({
      id: UUIDString;
      name: string;
      corporationNumber?: string | null;
      status: string;
      fiscalYearEndMonth: number;
      businessType: BusinessType;
      industry?: string | null;
      contactEmail?: string | null;
      contactPhone?: string | null;
      address?: string | null;
      companyRoles_on_company: ({
        id: UUIDString;
        role: CompanyRoleType;
        title?: string | null;
        ownershipPercent?: number | null;
        person: {
          id: UUIDString;
        } & Person_Key;
      } & CompanyRole_Key)[];
      companyRegistrations_on_company: ({
        id: UUIDString;
        authority: string;
        registrationType: string;
        jurisdiction?: string | null;
        registrationNumber?: string | null;
        status?: string | null;
        registeredAt?: DateString | null;
        expiresAt?: DateString | null;
      } & CompanyRegistration_Key)[];
      filingObligations_on_company: ({
        id: UUIDString;
        reportCode: string;
        reportName: string;
        authority?: string | null;
        frequency: FilingFrequency;
        nextPeriodEnd: DateString;
        nextDueDate: DateString;
        status: FilingWorkStatus;
        filingPeriods_on_obligation: ({
          id: UUIDString;
          periodEnd: DateString;
          dueDate: DateString;
          outcome: FilingOutcome;
          filedAt: DateString;
        } & FilingPeriod_Key)[];
      } & FilingObligation_Key)[];
    } & Company_Key)[];
  } & Workspace_Key;
}

export interface ClientGetWorkspaceDetailVariables {
  id: UUIDString;
}

export interface ClientListConversationMessagesData {
  conversationMessages: ({
    id: UUIDString;
    kind: ConversationMessageKind;
    body: string;
    createdAt: TimestampString;
    author: {
      id: string;
      displayName: string;
      email: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
  } & ConversationMessage_Key)[];
}

export interface ClientListConversationMessagesVariables {
  conversationId: UUIDString;
}

export interface ClientListSharedNotesData {
  clientNotes: ({
    id: UUIDString;
    body: string;
    isPinned: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
    company?: {
      id: UUIDString;
      name: string;
    } & Company_Key;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
  } & ClientNote_Key)[];
}

export interface ClientListSharedNotesVariables {
  workspaceId: UUIDString;
}

export interface ClientListWorkspaceDocumentsData {
  workspaceDocuments: ({
    id: UUIDString;
    displayFilename: string;
    contentType: string;
    sizeBytes: number;
    createdAt: TimestampString;
    state: DocumentState;
    category?: DocumentCategory | null;
    periodYear?: number | null;
    periodMonth?: number | null;
    periodQuarter?: number | null;
    suggestedCategory?: DocumentCategory | null;
    suggestedYear?: number | null;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
    company?: {
      id: UUIDString;
      name: string;
      fiscalYearEndMonth: number;
      businessType: BusinessType;
      localFolderName?: string | null;
    } & Company_Key;
    uploadedBy: {
      id: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
  } & WorkspaceDocument_Key)[];
}

export interface ClientListWorkspaceDocumentsVariables {
  workspaceId: UUIDString;
}

export interface ClientNote_Key {
  id: UUIDString;
  __typename?: 'ClientNote_Key';
}

export interface CloseAccessRequestData {
  workspaceAccessRequest_update?: WorkspaceAccessRequest_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface CloseAccessRequestVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  status: AccessRequestStatus;
  decisionNote?: string | null;
  actorId: string;
  action: string;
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

export interface CreateAccessRequestData {
  workspaceAccessRequest_insert: WorkspaceAccessRequest_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateAccessRequestVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  requestedById: string;
  email: string;
  displayName?: string | null;
  access: MemberAccess;
  scope?: string[] | null;
  message?: string | null;
}

export interface CreateAuthorizationData {
  companyAuthorization_insert: CompanyAuthorization_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateAuthorizationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId: UUIDString;
  authorityName: string;
  registryType: string;
  isAuthorized: boolean;
  status?: string | null;
  notes?: string | null;
  adminId: string;
}

export interface CreateClientNoteData {
  clientNote_insert: ClientNote_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateClientNoteVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId?: UUIDString | null;
  personId?: UUIDString | null;
  body: string;
  isPinned?: boolean;
  followUpOn?: DateString | null;
  sharedWithClient?: boolean;
  adminId: string;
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
}

export interface CreateCompanyData {
  company_insert: Company_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateCompanyRoleData {
  companyRole_insert: CompanyRole_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateCompanyRoleVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId: UUIDString;
  personId: UUIDString;
  role: CompanyRoleType;
  title?: string | null;
  ownershipPercent?: number | null;
  startDate?: DateString | null;
  endDate?: DateString | null;
  notes?: string | null;
  adminId: string;
}

export interface CreateCompanyVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  name: string;
  businessType?: BusinessType;
  ownerId?: UUIDString | null;
  localFolderName?: string | null;
  corporationNumber?: string | null;
  status: string;
  fiscalYearEndMonth: number;
  industry?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  adminId: string;
}

export interface CreateConversationData {
  conversation_insert: Conversation_Key;
  conversationMessage_insert: ConversationMessage_Key;
  conversationRead_upsert: ConversationRead_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateConversationVariables {
  id: UUIDString;
  entityId: string;
  messageId: UUIDString;
  workspaceId: UUIDString;
  companyId?: UUIDString | null;
  personId?: UUIDString | null;
  subject: string;
  body: string;
  status: ConversationStatus;
  actorId: string;
}

export interface CreateCredentialData {
  credential_insert: Credential_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateCredentialVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId?: UUIDString | null;
  personId?: UUIDString | null;
  label: string;
  agency?: string | null;
  usernameCiphertext?: string | null;
  secretCiphertext: string;
  keyName: string;
  notes?: string | null;
  adminId: string;
}

export interface CreateFilingObligationData {
  filingObligation_insert: FilingObligation_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateFilingObligationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId?: UUIDString | null;
  personId?: UUIDString | null;
  reportCode: string;
  reportName: string;
  authority?: string | null;
  frequency: FilingFrequency;
  nextPeriodEnd: DateString;
  nextDueDate: DateString;
  status?: FilingWorkStatus;
  notes?: string | null;
  adminId: string;
}

export interface CreateLearningEntryData {
  adminLearningEntry_insert: AdminLearningEntry_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateLearningEntryVariables {
  id: UUIDString;
  entityId: string;
  title?: string | null;
  topic?: string | null;
  body: string;
  adminId: string;
}

export interface CreateLedgerRuleData {
  ledgerRule_insert: LedgerRule_Key;
}

export interface CreateLedgerRuleVariables {
  id: UUIDString;
  workspaceId: UUIDString;
  companyId?: UUIDString | null;
  personId?: UUIDString | null;
  bookKey: string;
  pattern: string;
  categoryId: UUIDString;
  actorId: string;
}

export interface CreatePersonData {
  person_insert: Person_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreatePersonVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  firstName: string;
  lastName: string;
  preferredName?: string | null;
  relationship: PersonRelationship;
  contactEmail?: string | null;
  contactPhone?: string | null;
  filesPersonalTaxes?: boolean;
  adminId: string;
}

export interface CreateRegistrationData {
  companyRegistration_insert: CompanyRegistration_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateRegistrationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId: UUIDString;
  authority: string;
  registrationType: string;
  jurisdiction?: string | null;
  registrationNumber?: string | null;
  status?: string | null;
  registeredAt?: DateString | null;
  expiresAt?: DateString | null;
  notes?: string | null;
  adminId: string;
}

export interface CreateStaffUserProfileData {
  userProfile_insert: UserProfile_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateStaffUserProfileVariables {
  id: string;
  email: string;
  displayName: string;
  canRevealSecrets: boolean;
  adminId: string;
}

export interface CreateStatementFormatData {
  statementFormat_insert: StatementFormat_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface CreateStatementFormatVariables {
  id: UUIDString;
  name: string;
  configuration: unknown;
  actorId: string;
}

export interface Credential_Key {
  id: UUIDString;
  __typename?: 'Credential_Key';
}

export interface DeactivateWorkspaceDocumentData {
  workspaceDocument_update?: WorkspaceDocument_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeactivateWorkspaceDocumentVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  actorId: string;
}

export interface DeleteAuthorizationData {
  companyAuthorization_delete?: CompanyAuthorization_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteAuthorizationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteClientNoteData {
  clientNote_delete?: ClientNote_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteClientNoteVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteCompanyData {
  companyRegistration_deleteMany: number;
  companyAuthorization_deleteMany: number;
  companyRole_deleteMany: number;
  company_delete?: Company_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteCompanyRoleData {
  companyRole_delete?: CompanyRole_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteCompanyRoleVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteCompanyVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteCredentialData {
  credential_delete?: Credential_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteCredentialVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteFilingObligationData {
  filingPeriod_deleteMany: number;
  filingObligation_delete?: FilingObligation_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteFilingObligationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteLearningEntryData {
  adminLearningEntry_delete?: AdminLearningEntry_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteLearningEntryVariables {
  id: UUIDString;
  entityId: string;
  adminId: string;
}

export interface DeleteLedgerCategoryData {
  ledgerRule_deleteMany: number;
  oldEvents: number;
  newEvents: number;
  ledgerCategory_delete?: LedgerCategory_Key | null;
}

export interface DeleteLedgerCategoryVariables {
  id: UUIDString;
}

export interface DeleteLedgerImportData {
  ledgerCategoryEvent_deleteMany: number;
  ledgerTransaction_deleteMany: number;
  ledgerImport_delete?: LedgerImport_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteLedgerImportVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  actorId: string;
  metadata?: unknown | null;
}

export interface DeleteLedgerRuleData {
  ledgerRule_delete?: LedgerRule_Key | null;
}

export interface DeleteLedgerRuleVariables {
  id: UUIDString;
}

export interface DeleteLedgerTransactionsData {
  ledgerCategoryEvent_deleteMany: number;
  ledgerTransaction_deleteMany: number;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteLedgerTransactionsVariables {
  ids: UUIDString[];
  workspaceId: UUIDString;
  actorId: string;
  metadata?: unknown | null;
}

export interface DeletePersonData {
  person_delete?: Person_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeletePersonVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteRegistrationData {
  companyRegistration_delete?: CompanyRegistration_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface DeleteRegistrationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface DeleteUnactivatedWorkspaceData {
  auditEvent_updateMany: number;
  workspaceAccessRequest_deleteMany: number;
  workspaceInvitation_deleteMany: number;
  workspaceMembership_deleteMany: number;
  staffAssignment_deleteMany: number;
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

export interface FileWorkspaceDocumentData {
  workspaceDocument_update?: WorkspaceDocument_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface FileWorkspaceDocumentVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  displayFilename: string;
  personId?: UUIDString | null;
  companyId?: UUIDString | null;
  category: DocumentCategory;
  periodYear?: number | null;
  periodMonth?: number | null;
  periodQuarter?: number | null;
  detail?: string | null;
  visibility: DocumentVisibility;
  reviewerId: string;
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

export interface GetAccessRequestForServerData {
  workspaceAccessRequest?: {
    id: UUIDString;
    email: string;
    displayName?: string | null;
    access: MemberAccess;
    scope?: string[] | null;
    status: AccessRequestStatus;
    workspace: {
      id: UUIDString;
      status: string;
    } & Workspace_Key;
    requestedBy: {
      id: string;
    } & UserProfile_Key;
  } & WorkspaceAccessRequest_Key;
}

export interface GetAccessRequestForServerVariables {
  id: UUIDString;
}

export interface GetAuthorizationForServerData {
  companyAuthorization?: {
    id: UUIDString;
    company: {
      id: UUIDString;
      workspace: {
        id: UUIDString;
      } & Workspace_Key;
    } & Company_Key;
  } & CompanyAuthorization_Key;
}

export interface GetAuthorizationForServerVariables {
  id: UUIDString;
}

export interface GetCategorySetData {
  categorySet?: {
    id: UUIDString;
    name: string;
    items: string[];
  } & CategorySet_Key;
}

export interface GetCategorySetVariables {
  id: UUIDString;
}

export interface GetClientNoteForServerData {
  clientNote?: {
    id: UUIDString;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & ClientNote_Key;
}

export interface GetClientNoteForServerVariables {
  id: UUIDString;
}

export interface GetCompanyForServerData {
  company?: {
    id: UUIDString;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & Company_Key;
}

export interface GetCompanyForServerVariables {
  id: UUIDString;
}

export interface GetCompanyRoleForServerData {
  companyRole?: {
    id: UUIDString;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & CompanyRole_Key;
}

export interface GetCompanyRoleForServerVariables {
  id: UUIDString;
}

export interface GetConversationEmailsSettingData {
  userProfile?: {
    id: string;
    conversationEmails: boolean;
  } & UserProfile_Key;
}

export interface GetConversationEmailsSettingVariables {
  userId: string;
}

export interface GetConversationForNoticesData {
  conversation?: {
    id: UUIDString;
    company?: {
      id: UUIDString;
    } & Company_Key;
    person?: {
      id: UUIDString;
    } & Person_Key;
    workspace: {
      id: UUIDString;
      status: string;
      workspaceMemberships_on_workspace: ({
        role: WorkspaceRole;
        access: MemberAccess;
        scope?: string[] | null;
        user: {
          id: string;
          email: string;
          displayName: string;
          isActive: boolean;
          platformRole: PlatformRole;
          conversationEmails: boolean;
        } & UserProfile_Key;
      })[];
    } & Workspace_Key;
    conversationReads_on_conversation: ({
      user: {
        id: string;
      } & UserProfile_Key;
      lastReadAt: TimestampString;
    })[];
    conversationNotices_on_conversation: ({
      user: {
        id: string;
      } & UserProfile_Key;
      lastSentAt: TimestampString;
    })[];
  } & Conversation_Key;
}

export interface GetConversationForNoticesVariables {
  id: UUIDString;
}

export interface GetConversationForServerData {
  conversation?: {
    id: UUIDString;
    subject: string;
    status: ConversationStatus;
    workspace: {
      id: UUIDString;
      name: string;
    } & Workspace_Key;
    company?: {
      id: UUIDString;
    } & Company_Key;
    person?: {
      id: UUIDString;
    } & Person_Key;
  } & Conversation_Key;
}

export interface GetConversationForServerVariables {
  id: UUIDString;
}

export interface GetCredentialForServerData {
  credential?: {
    id: UUIDString;
    label: string;
    usernameCiphertext?: string | null;
    secretCiphertext: string;
    keyName: string;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & Credential_Key;
}

export interface GetCredentialForServerVariables {
  id: UUIDString;
}

export interface GetDocumentForServerData {
  workspaceDocument?: {
    id: UUIDString;
    storagePath: string;
    displayFilename: string;
    contentType: string;
    sizeBytes: number;
    state: DocumentState;
    visibility: DocumentVisibility;
    isActive: boolean;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
    uploadedBy: {
      id: string;
    } & UserProfile_Key;
    person?: {
      id: UUIDString;
    } & Person_Key;
    company?: {
      id: UUIDString;
    } & Company_Key;
  } & WorkspaceDocument_Key;
}

export interface GetDocumentForServerVariables {
  id: UUIDString;
}

export interface GetFilingObligationForServerData {
  filingObligation?: {
    id: UUIDString;
    reportCode: string;
    frequency: FilingFrequency;
    nextPeriodEnd: DateString;
    nextDueDate: DateString;
    isActive: boolean;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
    filingPeriods_on_obligation: ({
      id: UUIDString;
      periodEnd: DateString;
    } & FilingPeriod_Key)[];
  } & FilingObligation_Key;
}

export interface GetFilingObligationForServerVariables {
  id: UUIDString;
}

export interface GetFilingPeriodForServerData {
  filingPeriod?: {
    id: UUIDString;
    periodEnd: DateString;
    dueDate: DateString;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
    obligation: {
      id: UUIDString;
      filingPeriods_on_obligation: ({
        id: UUIDString;
      } & FilingPeriod_Key)[];
    } & FilingObligation_Key;
  } & FilingPeriod_Key;
}

export interface GetFilingPeriodForServerVariables {
  id: UUIDString;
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

export interface GetLearningEntryForServerData {
  adminLearningEntry?: {
    id: UUIDString;
  } & AdminLearningEntry_Key;
}

export interface GetLearningEntryForServerVariables {
  id: UUIDString;
}

export interface GetLedgerBookData {
  ledgerCategories: ({
    id: UUIDString;
    name: string;
    sortOrder: number;
    isActive: boolean;
  } & LedgerCategory_Key)[];
  ledgerRules: ({
    id: UUIDString;
    pattern: string;
    category: {
      id: UUIDString;
      name: string;
    } & LedgerCategory_Key;
  } & LedgerRule_Key)[];
  ledgerImports: ({
    id: UUIDString;
    accountName: string;
    fileName?: string | null;
    rowCount: number;
    skippedCount: number;
    createdAt: TimestampString;
    uploadedBy: {
      email: string;
    };
  } & LedgerImport_Key)[];
  ledgerTransactions: ({
    id: UUIDString;
    transactionDate: DateString;
    description: string;
    amount: number;
    accountName: string;
    taxIncluded: boolean;
    note?: string | null;
    categorizedAt?: TimestampString | null;
    category?: {
      id: UUIDString;
    } & LedgerCategory_Key;
    ledgerImport: {
      id: UUIDString;
    } & LedgerImport_Key;
  } & LedgerTransaction_Key)[];
}

export interface GetLedgerBookVariables {
  bookKey: string;
  from: DateString;
  to: DateString;
}

export interface GetLedgerCategoryForServerData {
  ledgerCategory?: {
    id: UUIDString;
    bookKey: string;
    name: string;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
    ledgerTransactions_on_category: ({
      id: UUIDString;
    } & LedgerTransaction_Key)[];
  } & LedgerCategory_Key;
}

export interface GetLedgerCategoryForServerVariables {
  id: UUIDString;
}

export interface GetLedgerImportForServerData {
  ledgerImport?: {
    id: UUIDString;
    bookKey: string;
    fileName?: string | null;
    accountName: string;
    rowCount: number;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & LedgerImport_Key;
}

export interface GetLedgerImportForServerVariables {
  id: UUIDString;
}

export interface GetLedgerRuleForServerData {
  ledgerRule?: {
    id: UUIDString;
    bookKey: string;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & LedgerRule_Key;
}

export interface GetLedgerRuleForServerVariables {
  id: UUIDString;
}

export interface GetLedgerTransactionsForServerData {
  ledgerTransactions: ({
    id: UUIDString;
    bookKey: string;
    transactionDate: DateString;
    description: string;
    amount: number;
    accountName: string;
    taxIncluded: boolean;
    note?: string | null;
    category?: {
      id: UUIDString;
      name: string;
    } & LedgerCategory_Key;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & LedgerTransaction_Key)[];
}

export interface GetLedgerTransactionsForServerVariables {
  ids: UUIDString[];
}

export interface GetMembershipForServerData {
  workspaceMembership?: {
    role: WorkspaceRole;
    isActive: boolean;
    acceptedAt?: TimestampString | null;
    access: MemberAccess;
    scope?: string[] | null;
    workspace: {
      status: string;
    };
  };
}

export interface GetMembershipForServerVariables {
  workspaceId: UUIDString;
  userId: string;
}

export interface GetPersonForServerData {
  person?: {
    id: UUIDString;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & Person_Key;
}

export interface GetPersonForServerVariables {
  id: UUIDString;
}

export interface GetPersonPiiForServerData {
  person?: {
    id: UUIDString;
    sinCiphertext?: string | null;
    sinLast3?: string | null;
    dateOfBirthCiphertext?: string | null;
    piiKeyVersion?: string | null;
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  } & Person_Key;
}

export interface GetPersonPiiForServerVariables {
  id: UUIDString;
}

export interface GetRegistrationForServerData {
  companyRegistration?: {
    id: UUIDString;
    company: {
      id: UUIDString;
      workspace: {
        id: UUIDString;
      } & Workspace_Key;
    } & Company_Key;
  } & CompanyRegistration_Key;
}

export interface GetRegistrationForServerVariables {
  id: UUIDString;
}

export interface GetStaffAssignmentData {
  staffAssignment?: {
    createdAt: TimestampString;
  };
}

export interface GetStaffAssignmentVariables {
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
    canRevealSecrets: boolean;
    staffJoinedAt?: TimestampString | null;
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
    contactEmail?: string | null;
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

export interface InsertFiledWorkspaceDocumentData {
  workspaceDocument_insert: WorkspaceDocument_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface InsertFiledWorkspaceDocumentVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  storagePath: string;
  displayFilename: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedById: string;
  visibility: DocumentVisibility;
  personId?: UUIDString | null;
  companyId?: UUIDString | null;
  category: DocumentCategory;
  periodYear?: number | null;
  periodMonth?: number | null;
  periodQuarter?: number | null;
  detail?: string | null;
}

export interface InsertWorkspaceDocumentData {
  workspaceDocument_insert: WorkspaceDocument_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface InsertWorkspaceDocumentVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  storagePath: string;
  displayFilename: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedById: string;
  visibility: DocumentVisibility;
  suggestedCategory?: DocumentCategory | null;
  suggestedYear?: number | null;
  personId?: UUIDString | null;
  companyId?: UUIDString | null;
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

export interface ListCategorySetsData {
  categorySets: ({
    id: UUIDString;
    name: string;
    description?: string | null;
    items: string[];
    isActive: boolean;
  } & CategorySet_Key)[];
}

export interface ListDocumentsForExportData {
  workspace?: {
    id: UUIDString;
    name: string;
    workspaceCode: string;
  } & Workspace_Key;
  workspaceDocuments: ({
    id: UUIDString;
    storagePath: string;
    displayFilename: string;
    sizeBytes: number;
    state: DocumentState;
    category?: DocumentCategory | null;
    periodYear?: number | null;
    periodMonth?: number | null;
    periodQuarter?: number | null;
    detail?: string | null;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
    company?: {
      id: UUIDString;
      name: string;
      fiscalYearEndMonth: number;
      businessType: BusinessType;
      localFolderName?: string | null;
    } & Company_Key;
  } & WorkspaceDocument_Key)[];
}

export interface ListDocumentsForExportVariables {
  workspaceId: UUIDString;
}

export interface ListLedgerFingerprintsData {
  ledgerTransactions: ({
    fingerprint: string;
  })[];
}

export interface ListLedgerFingerprintsVariables {
  bookKey: string;
  from: DateString;
  to: DateString;
}

export interface ListLedgerRulesForImportData {
  ledgerRules: ({
    pattern: string;
    category: {
      id: UUIDString;
      isActive: boolean;
    } & LedgerCategory_Key;
  })[];
}

export interface ListLedgerRulesForImportVariables {
  bookKey: string;
}

export interface ListPlatformAdminsData {
  userProfiles: ({
    id: string;
    email: string;
  } & UserProfile_Key)[];
}

export interface ListStaffAssignmentsForUserData {
  staffAssignments: ({
    workspace: {
      id: UUIDString;
    } & Workspace_Key;
  })[];
}

export interface ListStaffAssignmentsForUserVariables {
  userId: string;
}

export interface ListStaffData {
  userProfiles: ({
    id: string;
    email: string;
    displayName: string;
    platformRole: PlatformRole;
    isActive: boolean;
    canRevealSecrets: boolean;
    staffJoinedAt?: TimestampString | null;
    createdAt: TimestampString;
    staffAssignments_on_user: ({
      workspace: {
        id: UUIDString;
        name: string;
        workspaceCode: string;
      } & Workspace_Key;
    })[];
  } & UserProfile_Key)[];
}

export interface ListStatementFormatsData {
  statementFormats: ({
    id: UUIDString;
    name: string;
    configuration: unknown;
    isActive: boolean;
    updatedAt: TimestampString;
  } & StatementFormat_Key)[];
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

export interface ListWorkspaceConversationsData {
  conversations: ({
    id: UUIDString;
    subject: string;
    status: ConversationStatus;
    lastMessageAt: TimestampString;
    createdAt: TimestampString;
    company?: {
      id: UUIDString;
      name: string;
    } & Company_Key;
    person?: {
      id: UUIDString;
      firstName: string;
      lastName: string;
      preferredName?: string | null;
    } & Person_Key;
    lastMessageBy?: {
      id: string;
      displayName: string;
      platformRole: PlatformRole;
    } & UserProfile_Key;
    conversationReads_on_conversation: ({
      lastReadAt: TimestampString;
    })[];
  } & Conversation_Key)[];
}

export interface ListWorkspaceConversationsVariables {
  workspaceId: UUIDString;
  userId: string;
}

export interface ListWorkspaceMembersForClientData {
  workspaceMemberships: ({
    role: WorkspaceRole;
    isActive: boolean;
    acceptedAt?: TimestampString | null;
    invitedAt: TimestampString;
    access: MemberAccess;
    scope?: string[] | null;
    user: {
      id: string;
      email: string;
      displayName: string;
      isActive: boolean;
      platformRole: PlatformRole;
    } & UserProfile_Key;
  })[];
  workspaceAccessRequests: ({
    id: UUIDString;
    email: string;
    displayName?: string | null;
    access: MemberAccess;
    scope?: string[] | null;
    status: AccessRequestStatus;
    decisionNote?: string | null;
    createdAt: TimestampString;
    requestedBy: {
      email: string;
    };
  } & WorkspaceAccessRequest_Key)[];
}

export interface ListWorkspaceMembersForClientVariables {
  workspaceId: UUIDString;
}

export interface MarkConversationReadData {
  conversationRead_upsert: ConversationRead_Key;
}

export interface MarkConversationReadVariables {
  conversationId: UUIDString;
  userId: string;
}

export interface MarkStaffJoinedData {
  userProfile_update?: UserProfile_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface MarkStaffJoinedVariables {
  id: string;
}

export interface ParserProfile_Key {
  id: UUIDString;
  __typename?: 'ParserProfile_Key';
}

export interface Person_Key {
  id: UUIDString;
  __typename?: 'Person_Key';
}

export interface RecordAuditEventData {
  auditEvent_insert: AuditEvent_Key;
}

export interface RecordAuditEventVariables {
  actorId: string;
  workspaceId?: UUIDString | null;
  action: string;
  entityType: string;
  entityId: string;
}

export interface RecordConversationNoticeData {
  conversationNotice_upsert: ConversationNotice_Key;
}

export interface RecordConversationNoticeVariables {
  conversationId: UUIDString;
  userId: string;
}

export interface RecordCredentialRevealData {
  credential_update?: Credential_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface RecordCredentialRevealVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  adminId: string;
}

export interface RecordFilingPeriodData {
  filingPeriod_insert: FilingPeriod_Key;
  filingObligation_update?: FilingObligation_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface RecordFilingPeriodVariables {
  periodId: UUIDString;
  entityId: string;
  obligationId: UUIDString;
  workspaceId: UUIDString;
  periodEnd: DateString;
  dueDate: DateString;
  outcome: FilingOutcome;
  filedAt: DateString;
  confirmationNumber?: string | null;
  notes?: string | null;
  nextPeriodEnd: DateString;
  nextDueDate: DateString;
  stillActive: boolean;
  metadata?: unknown | null;
  adminId: string;
}

export interface ReissueWorkspaceInvitationData {
  workspaceInvitation_updateMany: number;
  workspaceMembership_update?: WorkspaceMembership_Key | null;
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

export interface RemoveStaffAssignmentData {
  staffAssignment_delete?: StaffAssignment_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface RemoveStaffAssignmentVariables {
  workspaceId: UUIDString;
  userId: string;
  adminId: string;
}

export interface ReplaceWorkspaceContactData {
  workspaceInvitation_updateMany: number;
  workspaceMembership_update?: WorkspaceMembership_Key | null;
  workspaceMembership_upsert: WorkspaceMembership_Key;
  workspace_update?: Workspace_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface ReplaceWorkspaceContactVariables {
  workspaceId: UUIDString;
  workspaceEntityId: string;
  oldEmail: string;
  oldUserId: string;
  newEmail: string;
  newUserId: string;
  role: WorkspaceRole;
  adminId: string;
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

export interface RevokeMemberInvitationsData {
  workspaceInvitation_updateMany: number;
}

export interface RevokeMemberInvitationsVariables {
  workspaceId: UUIDString;
  userId: string;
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

export interface SetClientNoteDoneData {
  clientNote_update?: ClientNote_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface SetClientNoteDoneVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  isDone: boolean;
  adminId: string;
}

export interface SetConversationEmailsData {
  userProfile_update?: UserProfile_Key | null;
}

export interface SetConversationEmailsVariables {
  userId: string;
  enabled: boolean;
}

export interface SetConversationStatusData {
  conversation_update?: Conversation_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface SetConversationStatusVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  status: ConversationStatus;
  actorId: string;
  metadata?: unknown | null;
}

export interface SetFilingWorkStatusData {
  filingObligation_update?: FilingObligation_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface SetFilingWorkStatusVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  status: FilingWorkStatus;
  metadata?: unknown | null;
  adminId: string;
}

export interface SetPersonPiiData {
  person_update?: Person_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface SetPersonPiiVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  sinCiphertext?: string | null;
  sinLast3?: string | null;
  dateOfBirthCiphertext?: string | null;
  hasDateOfBirth: boolean;
  piiKeyVersion?: string | null;
  adminId: string;
}

export interface SetWorkspaceStatusData {
  workspace_update?: Workspace_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface SetWorkspaceStatusVariables {
  id: UUIDString;
  entityId: string;
  status: string;
  adminId: string;
  action: string;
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

export interface UndoFilingPeriodData {
  filingPeriod_delete?: FilingPeriod_Key | null;
  filingObligation_update?: FilingObligation_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UndoFilingPeriodVariables {
  periodId: UUIDString;
  entityId: string;
  obligationId: UUIDString;
  workspaceId: UUIDString;
  periodEnd: DateString;
  dueDate: DateString;
  adminId: string;
}

export interface UpdateAuthorizationData {
  companyAuthorization_update?: CompanyAuthorization_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateAuthorizationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  authorityName: string;
  registryType: string;
  isAuthorized: boolean;
  status?: string | null;
  notes?: string | null;
  adminId: string;
}

export interface UpdateClientNoteData {
  clientNote_update?: ClientNote_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateClientNoteVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId?: UUIDString | null;
  personId?: UUIDString | null;
  body: string;
  isPinned?: boolean;
  followUpOn?: DateString | null;
  isDone?: boolean;
  sharedWithClient?: boolean;
  adminId: string;
}

export interface UpdateCompanyData {
  company_update?: Company_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateCompanyRoleData {
  companyRole_update?: CompanyRole_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateCompanyRoleVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  personId: UUIDString;
  role: CompanyRoleType;
  title?: string | null;
  ownershipPercent?: number | null;
  startDate?: DateString | null;
  endDate?: DateString | null;
  notes?: string | null;
  adminId: string;
}

export interface UpdateCompanyVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  name: string;
  businessType?: BusinessType;
  ownerId?: UUIDString | null;
  localFolderName?: string | null;
  corporationNumber?: string | null;
  status: string;
  fiscalYearEndMonth: number;
  industry?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  adminId: string;
}

export interface UpdateCredentialData {
  credential_update?: Credential_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateCredentialVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  companyId?: UUIDString | null;
  personId?: UUIDString | null;
  label: string;
  agency?: string | null;
  usernameCiphertext?: string | null;
  secretCiphertext: string;
  keyName: string;
  notes?: string | null;
  isActive?: boolean;
  adminId: string;
}

export interface UpdateFilingObligationData {
  filingObligation_update?: FilingObligation_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateFilingObligationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  reportCode: string;
  reportName: string;
  authority?: string | null;
  frequency: FilingFrequency;
  nextPeriodEnd: DateString;
  nextDueDate: DateString;
  status?: FilingWorkStatus;
  isActive?: boolean;
  notes?: string | null;
  adminId: string;
}

export interface UpdateLearningEntryData {
  adminLearningEntry_update?: AdminLearningEntry_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateLearningEntryVariables {
  id: UUIDString;
  entityId: string;
  title?: string | null;
  topic?: string | null;
  body: string;
  adminId: string;
}

export interface UpdateLedgerCategoryData {
  ledgerCategory_update?: LedgerCategory_Key | null;
}

export interface UpdateLedgerCategoryVariables {
  id: UUIDString;
  name: string;
  isActive: boolean;
  sortOrder: number;
}

export interface UpdateLedgerTransactionDetailsData {
  ledgerTransaction_update?: LedgerTransaction_Key | null;
}

export interface UpdateLedgerTransactionDetailsVariables {
  id: UUIDString;
  taxIncluded: boolean;
  note?: string | null;
}

export interface UpdatePersonData {
  person_update?: Person_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdatePersonVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  firstName: string;
  lastName: string;
  preferredName?: string | null;
  relationship: PersonRelationship;
  contactEmail?: string | null;
  contactPhone?: string | null;
  isActive: boolean;
  filesPersonalTaxes?: boolean;
  adminId: string;
}

export interface UpdateRegistrationData {
  companyRegistration_update?: CompanyRegistration_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateRegistrationVariables {
  id: UUIDString;
  entityId: string;
  workspaceId: UUIDString;
  authority: string;
  registrationType: string;
  jurisdiction?: string | null;
  registrationNumber?: string | null;
  status?: string | null;
  registeredAt?: DateString | null;
  expiresAt?: DateString | null;
  notes?: string | null;
  adminId: string;
}

export interface UpdateStaffProfileData {
  userProfile_update?: UserProfile_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateStaffProfileVariables {
  id: string;
  displayName: string;
  canRevealSecrets: boolean;
  adminId: string;
}

export interface UpdateStatementFormatData {
  statementFormat_update?: StatementFormat_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateStatementFormatVariables {
  id: UUIDString;
  name: string;
  configuration: unknown;
  isActive: boolean;
  actorId: string;
}

export interface UpdateWorkspaceMemberData {
  workspaceMembership_update?: WorkspaceMembership_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateWorkspaceMemberVariables {
  workspaceId: UUIDString;
  userId: string;
  role: WorkspaceRole;
  access: MemberAccess;
  scope?: string[] | null;
  isActive: boolean;
  actorId: string;
  action: string;
}

export interface UpdateWorkspaceProfileData {
  workspace_update?: Workspace_Key | null;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpdateWorkspaceProfileVariables {
  id: UUIDString;
  entityId: string;
  name: string;
  contactPhone?: string | null;
  address?: string | null;
  adminId: string;
}

export interface UpsertCategorySetData {
  categorySet_upsert: CategorySet_Key;
  auditEvent_insert: AuditEvent_Key;
}

export interface UpsertCategorySetVariables {
  id: UUIDString;
  name: string;
  description?: string | null;
  items: string[];
  isActive: boolean;
  actorId: string;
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

/** Generated Node Admin SDK operation action function for the 'AdminGetWorkspaceDetail' Query. Allow users to execute without passing in DataConnect. */
export function adminGetWorkspaceDetail(dc: DataConnect, vars: AdminGetWorkspaceDetailVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminGetWorkspaceDetailData>>;
/** Generated Node Admin SDK operation action function for the 'AdminGetWorkspaceDetail' Query. Allow users to pass in custom DataConnect instances. */
export function adminGetWorkspaceDetail(vars: AdminGetWorkspaceDetailVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminGetWorkspaceDetailData>>;

/** Generated Node Admin SDK operation action function for the 'ClientGetWorkspaceDetail' Query. Allow users to execute without passing in DataConnect. */
export function clientGetWorkspaceDetail(dc: DataConnect, vars: ClientGetWorkspaceDetailVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientGetWorkspaceDetailData>>;
/** Generated Node Admin SDK operation action function for the 'ClientGetWorkspaceDetail' Query. Allow users to pass in custom DataConnect instances. */
export function clientGetWorkspaceDetail(vars: ClientGetWorkspaceDetailVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientGetWorkspaceDetailData>>;

/** Generated Node Admin SDK operation action function for the 'GetPersonForServer' Query. Allow users to execute without passing in DataConnect. */
export function getPersonForServer(dc: DataConnect, vars: GetPersonForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetPersonForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetPersonForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getPersonForServer(vars: GetPersonForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetPersonForServerData>>;

/** Generated Node Admin SDK operation action function for the 'GetCompanyForServer' Query. Allow users to execute without passing in DataConnect. */
export function getCompanyForServer(dc: DataConnect, vars: GetCompanyForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCompanyForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetCompanyForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getCompanyForServer(vars: GetCompanyForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCompanyForServerData>>;

/** Generated Node Admin SDK operation action function for the 'GetRegistrationForServer' Query. Allow users to execute without passing in DataConnect. */
export function getRegistrationForServer(dc: DataConnect, vars: GetRegistrationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetRegistrationForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetRegistrationForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getRegistrationForServer(vars: GetRegistrationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetRegistrationForServerData>>;

/** Generated Node Admin SDK operation action function for the 'GetAuthorizationForServer' Query. Allow users to execute without passing in DataConnect. */
export function getAuthorizationForServer(dc: DataConnect, vars: GetAuthorizationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetAuthorizationForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetAuthorizationForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getAuthorizationForServer(vars: GetAuthorizationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetAuthorizationForServerData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateWorkspaceProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function updateWorkspaceProfile(dc: DataConnect, vars: UpdateWorkspaceProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateWorkspaceProfileData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateWorkspaceProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateWorkspaceProfile(vars: UpdateWorkspaceProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateWorkspaceProfileData>>;

/** Generated Node Admin SDK operation action function for the 'CreatePerson' Mutation. Allow users to execute without passing in DataConnect. */
export function createPerson(dc: DataConnect, vars: CreatePersonVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreatePersonData>>;
/** Generated Node Admin SDK operation action function for the 'CreatePerson' Mutation. Allow users to pass in custom DataConnect instances. */
export function createPerson(vars: CreatePersonVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreatePersonData>>;

/** Generated Node Admin SDK operation action function for the 'UpdatePerson' Mutation. Allow users to execute without passing in DataConnect. */
export function updatePerson(dc: DataConnect, vars: UpdatePersonVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdatePersonData>>;
/** Generated Node Admin SDK operation action function for the 'UpdatePerson' Mutation. Allow users to pass in custom DataConnect instances. */
export function updatePerson(vars: UpdatePersonVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdatePersonData>>;

/** Generated Node Admin SDK operation action function for the 'DeletePerson' Mutation. Allow users to execute without passing in DataConnect. */
export function deletePerson(dc: DataConnect, vars: DeletePersonVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeletePersonData>>;
/** Generated Node Admin SDK operation action function for the 'DeletePerson' Mutation. Allow users to pass in custom DataConnect instances. */
export function deletePerson(vars: DeletePersonVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeletePersonData>>;

/** Generated Node Admin SDK operation action function for the 'CreateCompany' Mutation. Allow users to execute without passing in DataConnect. */
export function createCompany(dc: DataConnect, vars: CreateCompanyVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateCompanyData>>;
/** Generated Node Admin SDK operation action function for the 'CreateCompany' Mutation. Allow users to pass in custom DataConnect instances. */
export function createCompany(vars: CreateCompanyVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateCompanyData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateCompany' Mutation. Allow users to execute without passing in DataConnect. */
export function updateCompany(dc: DataConnect, vars: UpdateCompanyVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateCompanyData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateCompany' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateCompany(vars: UpdateCompanyVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateCompanyData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteCompany' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteCompany(dc: DataConnect, vars: DeleteCompanyVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteCompanyData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteCompany' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteCompany(vars: DeleteCompanyVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteCompanyData>>;

/** Generated Node Admin SDK operation action function for the 'CreateRegistration' Mutation. Allow users to execute without passing in DataConnect. */
export function createRegistration(dc: DataConnect, vars: CreateRegistrationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateRegistrationData>>;
/** Generated Node Admin SDK operation action function for the 'CreateRegistration' Mutation. Allow users to pass in custom DataConnect instances. */
export function createRegistration(vars: CreateRegistrationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateRegistrationData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateRegistration' Mutation. Allow users to execute without passing in DataConnect. */
export function updateRegistration(dc: DataConnect, vars: UpdateRegistrationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateRegistrationData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateRegistration' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateRegistration(vars: UpdateRegistrationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateRegistrationData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteRegistration' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteRegistration(dc: DataConnect, vars: DeleteRegistrationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteRegistrationData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteRegistration' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteRegistration(vars: DeleteRegistrationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteRegistrationData>>;

/** Generated Node Admin SDK operation action function for the 'CreateAuthorization' Mutation. Allow users to execute without passing in DataConnect. */
export function createAuthorization(dc: DataConnect, vars: CreateAuthorizationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateAuthorizationData>>;
/** Generated Node Admin SDK operation action function for the 'CreateAuthorization' Mutation. Allow users to pass in custom DataConnect instances. */
export function createAuthorization(vars: CreateAuthorizationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateAuthorizationData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateAuthorization' Mutation. Allow users to execute without passing in DataConnect. */
export function updateAuthorization(dc: DataConnect, vars: UpdateAuthorizationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateAuthorizationData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateAuthorization' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateAuthorization(vars: UpdateAuthorizationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateAuthorizationData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteAuthorization' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteAuthorization(dc: DataConnect, vars: DeleteAuthorizationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteAuthorizationData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteAuthorization' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteAuthorization(vars: DeleteAuthorizationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteAuthorizationData>>;

/** Generated Node Admin SDK operation action function for the 'InsertWorkspaceDocument' Mutation. Allow users to execute without passing in DataConnect. */
export function insertWorkspaceDocument(dc: DataConnect, vars: InsertWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<InsertWorkspaceDocumentData>>;
/** Generated Node Admin SDK operation action function for the 'InsertWorkspaceDocument' Mutation. Allow users to pass in custom DataConnect instances. */
export function insertWorkspaceDocument(vars: InsertWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<InsertWorkspaceDocumentData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListWorkspaceDocuments' Query. Allow users to execute without passing in DataConnect. */
export function adminListWorkspaceDocuments(dc: DataConnect, vars: AdminListWorkspaceDocumentsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListWorkspaceDocumentsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListWorkspaceDocuments' Query. Allow users to pass in custom DataConnect instances. */
export function adminListWorkspaceDocuments(vars: AdminListWorkspaceDocumentsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListWorkspaceDocumentsData>>;

/** Generated Node Admin SDK operation action function for the 'ClientListWorkspaceDocuments' Query. Allow users to execute without passing in DataConnect. */
export function clientListWorkspaceDocuments(dc: DataConnect, vars: ClientListWorkspaceDocumentsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientListWorkspaceDocumentsData>>;
/** Generated Node Admin SDK operation action function for the 'ClientListWorkspaceDocuments' Query. Allow users to pass in custom DataConnect instances. */
export function clientListWorkspaceDocuments(vars: ClientListWorkspaceDocumentsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientListWorkspaceDocumentsData>>;

/** Generated Node Admin SDK operation action function for the 'GetDocumentForServer' Query. Allow users to execute without passing in DataConnect. */
export function getDocumentForServer(dc: DataConnect, vars: GetDocumentForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetDocumentForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetDocumentForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getDocumentForServer(vars: GetDocumentForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetDocumentForServerData>>;

/** Generated Node Admin SDK operation action function for the 'DeactivateWorkspaceDocument' Mutation. Allow users to execute without passing in DataConnect. */
export function deactivateWorkspaceDocument(dc: DataConnect, vars: DeactivateWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeactivateWorkspaceDocumentData>>;
/** Generated Node Admin SDK operation action function for the 'DeactivateWorkspaceDocument' Mutation. Allow users to pass in custom DataConnect instances. */
export function deactivateWorkspaceDocument(vars: DeactivateWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeactivateWorkspaceDocumentData>>;

/** Generated Node Admin SDK operation action function for the 'RecordAuditEvent' Mutation. Allow users to execute without passing in DataConnect. */
export function recordAuditEvent(dc: DataConnect, vars: RecordAuditEventVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordAuditEventData>>;
/** Generated Node Admin SDK operation action function for the 'RecordAuditEvent' Mutation. Allow users to pass in custom DataConnect instances. */
export function recordAuditEvent(vars: RecordAuditEventVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordAuditEventData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListDocumentsToReview' Query. Allow users to execute without passing in DataConnect. */
export function adminListDocumentsToReview(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListDocumentsToReviewData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListDocumentsToReview' Query. Allow users to pass in custom DataConnect instances. */
export function adminListDocumentsToReview(options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListDocumentsToReviewData>>;

/** Generated Node Admin SDK operation action function for the 'FileWorkspaceDocument' Mutation. Allow users to execute without passing in DataConnect. */
export function fileWorkspaceDocument(dc: DataConnect, vars: FileWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<FileWorkspaceDocumentData>>;
/** Generated Node Admin SDK operation action function for the 'FileWorkspaceDocument' Mutation. Allow users to pass in custom DataConnect instances. */
export function fileWorkspaceDocument(vars: FileWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<FileWorkspaceDocumentData>>;

/** Generated Node Admin SDK operation action function for the 'InsertFiledWorkspaceDocument' Mutation. Allow users to execute without passing in DataConnect. */
export function insertFiledWorkspaceDocument(dc: DataConnect, vars: InsertFiledWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<InsertFiledWorkspaceDocumentData>>;
/** Generated Node Admin SDK operation action function for the 'InsertFiledWorkspaceDocument' Mutation. Allow users to pass in custom DataConnect instances. */
export function insertFiledWorkspaceDocument(vars: InsertFiledWorkspaceDocumentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<InsertFiledWorkspaceDocumentData>>;

/** Generated Node Admin SDK operation action function for the 'ListDocumentsForExport' Query. Allow users to execute without passing in DataConnect. */
export function listDocumentsForExport(dc: DataConnect, vars: ListDocumentsForExportVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListDocumentsForExportData>>;
/** Generated Node Admin SDK operation action function for the 'ListDocumentsForExport' Query. Allow users to pass in custom DataConnect instances. */
export function listDocumentsForExport(vars: ListDocumentsForExportVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListDocumentsForExportData>>;

/** Generated Node Admin SDK operation action function for the 'ReplaceWorkspaceContact' Mutation. Allow users to execute without passing in DataConnect. */
export function replaceWorkspaceContact(dc: DataConnect, vars: ReplaceWorkspaceContactVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ReplaceWorkspaceContactData>>;
/** Generated Node Admin SDK operation action function for the 'ReplaceWorkspaceContact' Mutation. Allow users to pass in custom DataConnect instances. */
export function replaceWorkspaceContact(vars: ReplaceWorkspaceContactVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ReplaceWorkspaceContactData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListOpenFilings' Query. Allow users to execute without passing in DataConnect. */
export function adminListOpenFilings(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListOpenFilingsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListOpenFilings' Query. Allow users to pass in custom DataConnect instances. */
export function adminListOpenFilings(options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListOpenFilingsData>>;

/** Generated Node Admin SDK operation action function for the 'GetFilingObligationForServer' Query. Allow users to execute without passing in DataConnect. */
export function getFilingObligationForServer(dc: DataConnect, vars: GetFilingObligationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetFilingObligationForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetFilingObligationForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getFilingObligationForServer(vars: GetFilingObligationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetFilingObligationForServerData>>;

/** Generated Node Admin SDK operation action function for the 'GetFilingPeriodForServer' Query. Allow users to execute without passing in DataConnect. */
export function getFilingPeriodForServer(dc: DataConnect, vars: GetFilingPeriodForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetFilingPeriodForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetFilingPeriodForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getFilingPeriodForServer(vars: GetFilingPeriodForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetFilingPeriodForServerData>>;

/** Generated Node Admin SDK operation action function for the 'CreateFilingObligation' Mutation. Allow users to execute without passing in DataConnect. */
export function createFilingObligation(dc: DataConnect, vars: CreateFilingObligationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateFilingObligationData>>;
/** Generated Node Admin SDK operation action function for the 'CreateFilingObligation' Mutation. Allow users to pass in custom DataConnect instances. */
export function createFilingObligation(vars: CreateFilingObligationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateFilingObligationData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateFilingObligation' Mutation. Allow users to execute without passing in DataConnect. */
export function updateFilingObligation(dc: DataConnect, vars: UpdateFilingObligationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateFilingObligationData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateFilingObligation' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateFilingObligation(vars: UpdateFilingObligationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateFilingObligationData>>;

/** Generated Node Admin SDK operation action function for the 'SetFilingWorkStatus' Mutation. Allow users to execute without passing in DataConnect. */
export function setFilingWorkStatus(dc: DataConnect, vars: SetFilingWorkStatusVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetFilingWorkStatusData>>;
/** Generated Node Admin SDK operation action function for the 'SetFilingWorkStatus' Mutation. Allow users to pass in custom DataConnect instances. */
export function setFilingWorkStatus(vars: SetFilingWorkStatusVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetFilingWorkStatusData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteFilingObligation' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteFilingObligation(dc: DataConnect, vars: DeleteFilingObligationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteFilingObligationData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteFilingObligation' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteFilingObligation(vars: DeleteFilingObligationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteFilingObligationData>>;

/** Generated Node Admin SDK operation action function for the 'RecordFilingPeriod' Mutation. Allow users to execute without passing in DataConnect. */
export function recordFilingPeriod(dc: DataConnect, vars: RecordFilingPeriodVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordFilingPeriodData>>;
/** Generated Node Admin SDK operation action function for the 'RecordFilingPeriod' Mutation. Allow users to pass in custom DataConnect instances. */
export function recordFilingPeriod(vars: RecordFilingPeriodVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordFilingPeriodData>>;

/** Generated Node Admin SDK operation action function for the 'UndoFilingPeriod' Mutation. Allow users to execute without passing in DataConnect. */
export function undoFilingPeriod(dc: DataConnect, vars: UndoFilingPeriodVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UndoFilingPeriodData>>;
/** Generated Node Admin SDK operation action function for the 'UndoFilingPeriod' Mutation. Allow users to pass in custom DataConnect instances. */
export function undoFilingPeriod(vars: UndoFilingPeriodVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UndoFilingPeriodData>>;

/** Generated Node Admin SDK operation action function for the 'GetClientNoteForServer' Query. Allow users to execute without passing in DataConnect. */
export function getClientNoteForServer(dc: DataConnect, vars: GetClientNoteForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetClientNoteForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetClientNoteForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getClientNoteForServer(vars: GetClientNoteForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetClientNoteForServerData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListOpenFollowUps' Query. Allow users to execute without passing in DataConnect. */
export function adminListOpenFollowUps(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListOpenFollowUpsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListOpenFollowUps' Query. Allow users to pass in custom DataConnect instances. */
export function adminListOpenFollowUps(options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListOpenFollowUpsData>>;

/** Generated Node Admin SDK operation action function for the 'CreateClientNote' Mutation. Allow users to execute without passing in DataConnect. */
export function createClientNote(dc: DataConnect, vars: CreateClientNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateClientNoteData>>;
/** Generated Node Admin SDK operation action function for the 'CreateClientNote' Mutation. Allow users to pass in custom DataConnect instances. */
export function createClientNote(vars: CreateClientNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateClientNoteData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateClientNote' Mutation. Allow users to execute without passing in DataConnect. */
export function updateClientNote(dc: DataConnect, vars: UpdateClientNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateClientNoteData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateClientNote' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateClientNote(vars: UpdateClientNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateClientNoteData>>;

/** Generated Node Admin SDK operation action function for the 'SetClientNoteDone' Mutation. Allow users to execute without passing in DataConnect. */
export function setClientNoteDone(dc: DataConnect, vars: SetClientNoteDoneVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetClientNoteDoneData>>;
/** Generated Node Admin SDK operation action function for the 'SetClientNoteDone' Mutation. Allow users to pass in custom DataConnect instances. */
export function setClientNoteDone(vars: SetClientNoteDoneVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetClientNoteDoneData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteClientNote' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteClientNote(dc: DataConnect, vars: DeleteClientNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteClientNoteData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteClientNote' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteClientNote(vars: DeleteClientNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteClientNoteData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListLearningEntries' Query. Allow users to execute without passing in DataConnect. */
export function adminListLearningEntries(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListLearningEntriesData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListLearningEntries' Query. Allow users to pass in custom DataConnect instances. */
export function adminListLearningEntries(options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListLearningEntriesData>>;

/** Generated Node Admin SDK operation action function for the 'GetLearningEntryForServer' Query. Allow users to execute without passing in DataConnect. */
export function getLearningEntryForServer(dc: DataConnect, vars: GetLearningEntryForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLearningEntryForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetLearningEntryForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getLearningEntryForServer(vars: GetLearningEntryForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLearningEntryForServerData>>;

/** Generated Node Admin SDK operation action function for the 'CreateLearningEntry' Mutation. Allow users to execute without passing in DataConnect. */
export function createLearningEntry(dc: DataConnect, vars: CreateLearningEntryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateLearningEntryData>>;
/** Generated Node Admin SDK operation action function for the 'CreateLearningEntry' Mutation. Allow users to pass in custom DataConnect instances. */
export function createLearningEntry(vars: CreateLearningEntryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateLearningEntryData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateLearningEntry' Mutation. Allow users to execute without passing in DataConnect. */
export function updateLearningEntry(dc: DataConnect, vars: UpdateLearningEntryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateLearningEntryData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateLearningEntry' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateLearningEntry(vars: UpdateLearningEntryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateLearningEntryData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteLearningEntry' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteLearningEntry(dc: DataConnect, vars: DeleteLearningEntryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLearningEntryData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteLearningEntry' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteLearningEntry(vars: DeleteLearningEntryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLearningEntryData>>;

/** Generated Node Admin SDK operation action function for the 'GetCredentialForServer' Query. Allow users to execute without passing in DataConnect. */
export function getCredentialForServer(dc: DataConnect, vars: GetCredentialForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCredentialForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetCredentialForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getCredentialForServer(vars: GetCredentialForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCredentialForServerData>>;

/** Generated Node Admin SDK operation action function for the 'CreateCredential' Mutation. Allow users to execute without passing in DataConnect. */
export function createCredential(dc: DataConnect, vars: CreateCredentialVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateCredentialData>>;
/** Generated Node Admin SDK operation action function for the 'CreateCredential' Mutation. Allow users to pass in custom DataConnect instances. */
export function createCredential(vars: CreateCredentialVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateCredentialData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateCredential' Mutation. Allow users to execute without passing in DataConnect. */
export function updateCredential(dc: DataConnect, vars: UpdateCredentialVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateCredentialData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateCredential' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateCredential(vars: UpdateCredentialVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateCredentialData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteCredential' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteCredential(dc: DataConnect, vars: DeleteCredentialVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteCredentialData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteCredential' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteCredential(vars: DeleteCredentialVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteCredentialData>>;

/** Generated Node Admin SDK operation action function for the 'RecordCredentialReveal' Mutation. Allow users to execute without passing in DataConnect. */
export function recordCredentialReveal(dc: DataConnect, vars: RecordCredentialRevealVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordCredentialRevealData>>;
/** Generated Node Admin SDK operation action function for the 'RecordCredentialReveal' Mutation. Allow users to pass in custom DataConnect instances. */
export function recordCredentialReveal(vars: RecordCredentialRevealVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordCredentialRevealData>>;

/** Generated Node Admin SDK operation action function for the 'GetPersonPiiForServer' Query. Allow users to execute without passing in DataConnect. */
export function getPersonPiiForServer(dc: DataConnect, vars: GetPersonPiiForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetPersonPiiForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetPersonPiiForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getPersonPiiForServer(vars: GetPersonPiiForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetPersonPiiForServerData>>;

/** Generated Node Admin SDK operation action function for the 'SetPersonPii' Mutation. Allow users to execute without passing in DataConnect. */
export function setPersonPii(dc: DataConnect, vars: SetPersonPiiVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetPersonPiiData>>;
/** Generated Node Admin SDK operation action function for the 'SetPersonPii' Mutation. Allow users to pass in custom DataConnect instances. */
export function setPersonPii(vars: SetPersonPiiVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetPersonPiiData>>;

/** Generated Node Admin SDK operation action function for the 'ListWorkspaceMembersForClient' Query. Allow users to execute without passing in DataConnect. */
export function listWorkspaceMembersForClient(dc: DataConnect, vars: ListWorkspaceMembersForClientVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListWorkspaceMembersForClientData>>;
/** Generated Node Admin SDK operation action function for the 'ListWorkspaceMembersForClient' Query. Allow users to pass in custom DataConnect instances. */
export function listWorkspaceMembersForClient(vars: ListWorkspaceMembersForClientVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListWorkspaceMembersForClientData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListPendingAccessRequests' Query. Allow users to execute without passing in DataConnect. */
export function adminListPendingAccessRequests(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListPendingAccessRequestsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListPendingAccessRequests' Query. Allow users to pass in custom DataConnect instances. */
export function adminListPendingAccessRequests(options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListPendingAccessRequestsData>>;

/** Generated Node Admin SDK operation action function for the 'GetAccessRequestForServer' Query. Allow users to execute without passing in DataConnect. */
export function getAccessRequestForServer(dc: DataConnect, vars: GetAccessRequestForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetAccessRequestForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetAccessRequestForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getAccessRequestForServer(vars: GetAccessRequestForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetAccessRequestForServerData>>;

/** Generated Node Admin SDK operation action function for the 'CreateAccessRequest' Mutation. Allow users to execute without passing in DataConnect. */
export function createAccessRequest(dc: DataConnect, vars: CreateAccessRequestVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateAccessRequestData>>;
/** Generated Node Admin SDK operation action function for the 'CreateAccessRequest' Mutation. Allow users to pass in custom DataConnect instances. */
export function createAccessRequest(vars: CreateAccessRequestVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateAccessRequestData>>;

/** Generated Node Admin SDK operation action function for the 'CloseAccessRequest' Mutation. Allow users to execute without passing in DataConnect. */
export function closeAccessRequest(dc: DataConnect, vars: CloseAccessRequestVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CloseAccessRequestData>>;
/** Generated Node Admin SDK operation action function for the 'CloseAccessRequest' Mutation. Allow users to pass in custom DataConnect instances. */
export function closeAccessRequest(vars: CloseAccessRequestVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CloseAccessRequestData>>;

/** Generated Node Admin SDK operation action function for the 'ApproveAccessRequest' Mutation. Allow users to execute without passing in DataConnect. */
export function approveAccessRequest(dc: DataConnect, vars: ApproveAccessRequestVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ApproveAccessRequestData>>;
/** Generated Node Admin SDK operation action function for the 'ApproveAccessRequest' Mutation. Allow users to pass in custom DataConnect instances. */
export function approveAccessRequest(vars: ApproveAccessRequestVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ApproveAccessRequestData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateWorkspaceMember' Mutation. Allow users to execute without passing in DataConnect. */
export function updateWorkspaceMember(dc: DataConnect, vars: UpdateWorkspaceMemberVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateWorkspaceMemberData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateWorkspaceMember' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateWorkspaceMember(vars: UpdateWorkspaceMemberVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateWorkspaceMemberData>>;

/** Generated Node Admin SDK operation action function for the 'RevokeMemberInvitations' Mutation. Allow users to execute without passing in DataConnect. */
export function revokeMemberInvitations(dc: DataConnect, vars: RevokeMemberInvitationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RevokeMemberInvitationsData>>;
/** Generated Node Admin SDK operation action function for the 'RevokeMemberInvitations' Mutation. Allow users to pass in custom DataConnect instances. */
export function revokeMemberInvitations(vars: RevokeMemberInvitationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RevokeMemberInvitationsData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListWorkspaceAuditEvents' Query. Allow users to execute without passing in DataConnect. */
export function adminListWorkspaceAuditEvents(dc: DataConnect, vars: AdminListWorkspaceAuditEventsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListWorkspaceAuditEventsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListWorkspaceAuditEvents' Query. Allow users to pass in custom DataConnect instances. */
export function adminListWorkspaceAuditEvents(vars: AdminListWorkspaceAuditEventsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListWorkspaceAuditEventsData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListAuditEvents' Query. Allow users to execute without passing in DataConnect. */
export function adminListAuditEvents(dc: DataConnect, vars?: AdminListAuditEventsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListAuditEventsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListAuditEvents' Query. Allow users to pass in custom DataConnect instances. */
export function adminListAuditEvents(vars?: AdminListAuditEventsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListAuditEventsData>>;

/** Generated Node Admin SDK operation action function for the 'ListStaff' Query. Allow users to execute without passing in DataConnect. */
export function listStaff(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<ListStaffData>>;
/** Generated Node Admin SDK operation action function for the 'ListStaff' Query. Allow users to pass in custom DataConnect instances. */
export function listStaff(options?: OperationOptions): Promise<ExecuteOperationResponse<ListStaffData>>;

/** Generated Node Admin SDK operation action function for the 'ListStaffAssignmentsForUser' Query. Allow users to execute without passing in DataConnect. */
export function listStaffAssignmentsForUser(dc: DataConnect, vars: ListStaffAssignmentsForUserVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListStaffAssignmentsForUserData>>;
/** Generated Node Admin SDK operation action function for the 'ListStaffAssignmentsForUser' Query. Allow users to pass in custom DataConnect instances. */
export function listStaffAssignmentsForUser(vars: ListStaffAssignmentsForUserVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListStaffAssignmentsForUserData>>;

/** Generated Node Admin SDK operation action function for the 'GetStaffAssignment' Query. Allow users to execute without passing in DataConnect. */
export function getStaffAssignment(dc: DataConnect, vars: GetStaffAssignmentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetStaffAssignmentData>>;
/** Generated Node Admin SDK operation action function for the 'GetStaffAssignment' Query. Allow users to pass in custom DataConnect instances. */
export function getStaffAssignment(vars: GetStaffAssignmentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetStaffAssignmentData>>;

/** Generated Node Admin SDK operation action function for the 'CreateStaffUserProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function createStaffUserProfile(dc: DataConnect, vars: CreateStaffUserProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateStaffUserProfileData>>;
/** Generated Node Admin SDK operation action function for the 'CreateStaffUserProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function createStaffUserProfile(vars: CreateStaffUserProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateStaffUserProfileData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateStaffProfile' Mutation. Allow users to execute without passing in DataConnect. */
export function updateStaffProfile(dc: DataConnect, vars: UpdateStaffProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateStaffProfileData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateStaffProfile' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateStaffProfile(vars: UpdateStaffProfileVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateStaffProfileData>>;

/** Generated Node Admin SDK operation action function for the 'MarkStaffJoined' Mutation. Allow users to execute without passing in DataConnect. */
export function markStaffJoined(dc: DataConnect, vars: MarkStaffJoinedVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<MarkStaffJoinedData>>;
/** Generated Node Admin SDK operation action function for the 'MarkStaffJoined' Mutation. Allow users to pass in custom DataConnect instances. */
export function markStaffJoined(vars: MarkStaffJoinedVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<MarkStaffJoinedData>>;

/** Generated Node Admin SDK operation action function for the 'AddStaffAssignment' Mutation. Allow users to execute without passing in DataConnect. */
export function addStaffAssignment(dc: DataConnect, vars: AddStaffAssignmentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddStaffAssignmentData>>;
/** Generated Node Admin SDK operation action function for the 'AddStaffAssignment' Mutation. Allow users to pass in custom DataConnect instances. */
export function addStaffAssignment(vars: AddStaffAssignmentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddStaffAssignmentData>>;

/** Generated Node Admin SDK operation action function for the 'RemoveStaffAssignment' Mutation. Allow users to execute without passing in DataConnect. */
export function removeStaffAssignment(dc: DataConnect, vars: RemoveStaffAssignmentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RemoveStaffAssignmentData>>;
/** Generated Node Admin SDK operation action function for the 'RemoveStaffAssignment' Mutation. Allow users to pass in custom DataConnect instances. */
export function removeStaffAssignment(vars: RemoveStaffAssignmentVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RemoveStaffAssignmentData>>;

/** Generated Node Admin SDK operation action function for the 'ListStatementFormats' Query. Allow users to execute without passing in DataConnect. */
export function listStatementFormats(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<ListStatementFormatsData>>;
/** Generated Node Admin SDK operation action function for the 'ListStatementFormats' Query. Allow users to pass in custom DataConnect instances. */
export function listStatementFormats(options?: OperationOptions): Promise<ExecuteOperationResponse<ListStatementFormatsData>>;

/** Generated Node Admin SDK operation action function for the 'CreateStatementFormat' Mutation. Allow users to execute without passing in DataConnect. */
export function createStatementFormat(dc: DataConnect, vars: CreateStatementFormatVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateStatementFormatData>>;
/** Generated Node Admin SDK operation action function for the 'CreateStatementFormat' Mutation. Allow users to pass in custom DataConnect instances. */
export function createStatementFormat(vars: CreateStatementFormatVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateStatementFormatData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateStatementFormat' Mutation. Allow users to execute without passing in DataConnect. */
export function updateStatementFormat(dc: DataConnect, vars: UpdateStatementFormatVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateStatementFormatData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateStatementFormat' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateStatementFormat(vars: UpdateStatementFormatVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateStatementFormatData>>;

/** Generated Node Admin SDK operation action function for the 'ListCategorySets' Query. Allow users to execute without passing in DataConnect. */
export function listCategorySets(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<ListCategorySetsData>>;
/** Generated Node Admin SDK operation action function for the 'ListCategorySets' Query. Allow users to pass in custom DataConnect instances. */
export function listCategorySets(options?: OperationOptions): Promise<ExecuteOperationResponse<ListCategorySetsData>>;

/** Generated Node Admin SDK operation action function for the 'GetCategorySet' Query. Allow users to execute without passing in DataConnect. */
export function getCategorySet(dc: DataConnect, vars: GetCategorySetVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCategorySetData>>;
/** Generated Node Admin SDK operation action function for the 'GetCategorySet' Query. Allow users to pass in custom DataConnect instances. */
export function getCategorySet(vars: GetCategorySetVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCategorySetData>>;

/** Generated Node Admin SDK operation action function for the 'UpsertCategorySet' Mutation. Allow users to execute without passing in DataConnect. */
export function upsertCategorySet(dc: DataConnect, vars: UpsertCategorySetVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpsertCategorySetData>>;
/** Generated Node Admin SDK operation action function for the 'UpsertCategorySet' Mutation. Allow users to pass in custom DataConnect instances. */
export function upsertCategorySet(vars: UpsertCategorySetVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpsertCategorySetData>>;

/** Generated Node Admin SDK operation action function for the 'GetLedgerBook' Query. Allow users to execute without passing in DataConnect. */
export function getLedgerBook(dc: DataConnect, vars: GetLedgerBookVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerBookData>>;
/** Generated Node Admin SDK operation action function for the 'GetLedgerBook' Query. Allow users to pass in custom DataConnect instances. */
export function getLedgerBook(vars: GetLedgerBookVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerBookData>>;

/** Generated Node Admin SDK operation action function for the 'ListLedgerFingerprints' Query. Allow users to execute without passing in DataConnect. */
export function listLedgerFingerprints(dc: DataConnect, vars: ListLedgerFingerprintsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListLedgerFingerprintsData>>;
/** Generated Node Admin SDK operation action function for the 'ListLedgerFingerprints' Query. Allow users to pass in custom DataConnect instances. */
export function listLedgerFingerprints(vars: ListLedgerFingerprintsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListLedgerFingerprintsData>>;

/** Generated Node Admin SDK operation action function for the 'ListLedgerRulesForImport' Query. Allow users to execute without passing in DataConnect. */
export function listLedgerRulesForImport(dc: DataConnect, vars: ListLedgerRulesForImportVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListLedgerRulesForImportData>>;
/** Generated Node Admin SDK operation action function for the 'ListLedgerRulesForImport' Query. Allow users to pass in custom DataConnect instances. */
export function listLedgerRulesForImport(vars: ListLedgerRulesForImportVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListLedgerRulesForImportData>>;

/** Generated Node Admin SDK operation action function for the 'GetLedgerCategoryForServer' Query. Allow users to execute without passing in DataConnect. */
export function getLedgerCategoryForServer(dc: DataConnect, vars: GetLedgerCategoryForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerCategoryForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetLedgerCategoryForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getLedgerCategoryForServer(vars: GetLedgerCategoryForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerCategoryForServerData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateLedgerCategory' Mutation. Allow users to execute without passing in DataConnect. */
export function updateLedgerCategory(dc: DataConnect, vars: UpdateLedgerCategoryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateLedgerCategoryData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateLedgerCategory' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateLedgerCategory(vars: UpdateLedgerCategoryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateLedgerCategoryData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteLedgerCategory' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteLedgerCategory(dc: DataConnect, vars: DeleteLedgerCategoryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerCategoryData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteLedgerCategory' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteLedgerCategory(vars: DeleteLedgerCategoryVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerCategoryData>>;

/** Generated Node Admin SDK operation action function for the 'CreateLedgerRule' Mutation. Allow users to execute without passing in DataConnect. */
export function createLedgerRule(dc: DataConnect, vars: CreateLedgerRuleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateLedgerRuleData>>;
/** Generated Node Admin SDK operation action function for the 'CreateLedgerRule' Mutation. Allow users to pass in custom DataConnect instances. */
export function createLedgerRule(vars: CreateLedgerRuleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateLedgerRuleData>>;

/** Generated Node Admin SDK operation action function for the 'GetLedgerRuleForServer' Query. Allow users to execute without passing in DataConnect. */
export function getLedgerRuleForServer(dc: DataConnect, vars: GetLedgerRuleForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerRuleForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetLedgerRuleForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getLedgerRuleForServer(vars: GetLedgerRuleForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerRuleForServerData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteLedgerRule' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteLedgerRule(dc: DataConnect, vars: DeleteLedgerRuleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerRuleData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteLedgerRule' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteLedgerRule(vars: DeleteLedgerRuleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerRuleData>>;

/** Generated Node Admin SDK operation action function for the 'GetLedgerImportForServer' Query. Allow users to execute without passing in DataConnect. */
export function getLedgerImportForServer(dc: DataConnect, vars: GetLedgerImportForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerImportForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetLedgerImportForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getLedgerImportForServer(vars: GetLedgerImportForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerImportForServerData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteLedgerImport' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteLedgerImport(dc: DataConnect, vars: DeleteLedgerImportVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerImportData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteLedgerImport' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteLedgerImport(vars: DeleteLedgerImportVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerImportData>>;

/** Generated Node Admin SDK operation action function for the 'GetLedgerTransactionsForServer' Query. Allow users to execute without passing in DataConnect. */
export function getLedgerTransactionsForServer(dc: DataConnect, vars: GetLedgerTransactionsForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerTransactionsForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetLedgerTransactionsForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getLedgerTransactionsForServer(vars: GetLedgerTransactionsForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetLedgerTransactionsForServerData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateLedgerTransactionDetails' Mutation. Allow users to execute without passing in DataConnect. */
export function updateLedgerTransactionDetails(dc: DataConnect, vars: UpdateLedgerTransactionDetailsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateLedgerTransactionDetailsData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateLedgerTransactionDetails' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateLedgerTransactionDetails(vars: UpdateLedgerTransactionDetailsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateLedgerTransactionDetailsData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteLedgerTransactions' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteLedgerTransactions(dc: DataConnect, vars: DeleteLedgerTransactionsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerTransactionsData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteLedgerTransactions' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteLedgerTransactions(vars: DeleteLedgerTransactionsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteLedgerTransactionsData>>;

/** Generated Node Admin SDK operation action function for the 'SetWorkspaceStatus' Mutation. Allow users to execute without passing in DataConnect. */
export function setWorkspaceStatus(dc: DataConnect, vars: SetWorkspaceStatusVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetWorkspaceStatusData>>;
/** Generated Node Admin SDK operation action function for the 'SetWorkspaceStatus' Mutation. Allow users to pass in custom DataConnect instances. */
export function setWorkspaceStatus(vars: SetWorkspaceStatusVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetWorkspaceStatusData>>;

/** Generated Node Admin SDK operation action function for the 'GetCompanyRoleForServer' Query. Allow users to execute without passing in DataConnect. */
export function getCompanyRoleForServer(dc: DataConnect, vars: GetCompanyRoleForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCompanyRoleForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetCompanyRoleForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getCompanyRoleForServer(vars: GetCompanyRoleForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetCompanyRoleForServerData>>;

/** Generated Node Admin SDK operation action function for the 'CreateCompanyRole' Mutation. Allow users to execute without passing in DataConnect. */
export function createCompanyRole(dc: DataConnect, vars: CreateCompanyRoleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateCompanyRoleData>>;
/** Generated Node Admin SDK operation action function for the 'CreateCompanyRole' Mutation. Allow users to pass in custom DataConnect instances. */
export function createCompanyRole(vars: CreateCompanyRoleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateCompanyRoleData>>;

/** Generated Node Admin SDK operation action function for the 'UpdateCompanyRole' Mutation. Allow users to execute without passing in DataConnect. */
export function updateCompanyRole(dc: DataConnect, vars: UpdateCompanyRoleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateCompanyRoleData>>;
/** Generated Node Admin SDK operation action function for the 'UpdateCompanyRole' Mutation. Allow users to pass in custom DataConnect instances. */
export function updateCompanyRole(vars: UpdateCompanyRoleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<UpdateCompanyRoleData>>;

/** Generated Node Admin SDK operation action function for the 'DeleteCompanyRole' Mutation. Allow users to execute without passing in DataConnect. */
export function deleteCompanyRole(dc: DataConnect, vars: DeleteCompanyRoleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteCompanyRoleData>>;
/** Generated Node Admin SDK operation action function for the 'DeleteCompanyRole' Mutation. Allow users to pass in custom DataConnect instances. */
export function deleteCompanyRole(vars: DeleteCompanyRoleVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<DeleteCompanyRoleData>>;

/** Generated Node Admin SDK operation action function for the 'ClientListSharedNotes' Query. Allow users to execute without passing in DataConnect. */
export function clientListSharedNotes(dc: DataConnect, vars: ClientListSharedNotesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientListSharedNotesData>>;
/** Generated Node Admin SDK operation action function for the 'ClientListSharedNotes' Query. Allow users to pass in custom DataConnect instances. */
export function clientListSharedNotes(vars: ClientListSharedNotesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientListSharedNotesData>>;

/** Generated Node Admin SDK operation action function for the 'AdminInviteMember' Mutation. Allow users to execute without passing in DataConnect. */
export function adminInviteMember(dc: DataConnect, vars: AdminInviteMemberVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminInviteMemberData>>;
/** Generated Node Admin SDK operation action function for the 'AdminInviteMember' Mutation. Allow users to pass in custom DataConnect instances. */
export function adminInviteMember(vars: AdminInviteMemberVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminInviteMemberData>>;

/** Generated Node Admin SDK operation action function for the 'AdminGetAuditSubjects' Query. Allow users to execute without passing in DataConnect. */
export function adminGetAuditSubjects(dc: DataConnect, vars: AdminGetAuditSubjectsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminGetAuditSubjectsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminGetAuditSubjects' Query. Allow users to pass in custom DataConnect instances. */
export function adminGetAuditSubjects(vars: AdminGetAuditSubjectsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminGetAuditSubjectsData>>;

/** Generated Node Admin SDK operation action function for the 'ListWorkspaceConversations' Query. Allow users to execute without passing in DataConnect. */
export function listWorkspaceConversations(dc: DataConnect, vars: ListWorkspaceConversationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListWorkspaceConversationsData>>;
/** Generated Node Admin SDK operation action function for the 'ListWorkspaceConversations' Query. Allow users to pass in custom DataConnect instances. */
export function listWorkspaceConversations(vars: ListWorkspaceConversationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ListWorkspaceConversationsData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListInboxConversations' Query. Allow users to execute without passing in DataConnect. */
export function adminListInboxConversations(dc: DataConnect, vars: AdminListInboxConversationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListInboxConversationsData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListInboxConversations' Query. Allow users to pass in custom DataConnect instances. */
export function adminListInboxConversations(vars: AdminListInboxConversationsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListInboxConversationsData>>;

/** Generated Node Admin SDK operation action function for the 'GetConversationForServer' Query. Allow users to execute without passing in DataConnect. */
export function getConversationForServer(dc: DataConnect, vars: GetConversationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetConversationForServerData>>;
/** Generated Node Admin SDK operation action function for the 'GetConversationForServer' Query. Allow users to pass in custom DataConnect instances. */
export function getConversationForServer(vars: GetConversationForServerVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetConversationForServerData>>;

/** Generated Node Admin SDK operation action function for the 'AdminListConversationMessages' Query. Allow users to execute without passing in DataConnect. */
export function adminListConversationMessages(dc: DataConnect, vars: AdminListConversationMessagesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListConversationMessagesData>>;
/** Generated Node Admin SDK operation action function for the 'AdminListConversationMessages' Query. Allow users to pass in custom DataConnect instances. */
export function adminListConversationMessages(vars: AdminListConversationMessagesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AdminListConversationMessagesData>>;

/** Generated Node Admin SDK operation action function for the 'ClientListConversationMessages' Query. Allow users to execute without passing in DataConnect. */
export function clientListConversationMessages(dc: DataConnect, vars: ClientListConversationMessagesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientListConversationMessagesData>>;
/** Generated Node Admin SDK operation action function for the 'ClientListConversationMessages' Query. Allow users to pass in custom DataConnect instances. */
export function clientListConversationMessages(vars: ClientListConversationMessagesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<ClientListConversationMessagesData>>;

/** Generated Node Admin SDK operation action function for the 'CreateConversation' Mutation. Allow users to execute without passing in DataConnect. */
export function createConversation(dc: DataConnect, vars: CreateConversationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateConversationData>>;
/** Generated Node Admin SDK operation action function for the 'CreateConversation' Mutation. Allow users to pass in custom DataConnect instances. */
export function createConversation(vars: CreateConversationVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateConversationData>>;

/** Generated Node Admin SDK operation action function for the 'AddConversationMessage' Mutation. Allow users to execute without passing in DataConnect. */
export function addConversationMessage(dc: DataConnect, vars: AddConversationMessageVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddConversationMessageData>>;
/** Generated Node Admin SDK operation action function for the 'AddConversationMessage' Mutation. Allow users to pass in custom DataConnect instances. */
export function addConversationMessage(vars: AddConversationMessageVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddConversationMessageData>>;

/** Generated Node Admin SDK operation action function for the 'AddConversationInternalNote' Mutation. Allow users to execute without passing in DataConnect. */
export function addConversationInternalNote(dc: DataConnect, vars: AddConversationInternalNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddConversationInternalNoteData>>;
/** Generated Node Admin SDK operation action function for the 'AddConversationInternalNote' Mutation. Allow users to pass in custom DataConnect instances. */
export function addConversationInternalNote(vars: AddConversationInternalNoteVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddConversationInternalNoteData>>;

/** Generated Node Admin SDK operation action function for the 'SetConversationStatus' Mutation. Allow users to execute without passing in DataConnect. */
export function setConversationStatus(dc: DataConnect, vars: SetConversationStatusVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetConversationStatusData>>;
/** Generated Node Admin SDK operation action function for the 'SetConversationStatus' Mutation. Allow users to pass in custom DataConnect instances. */
export function setConversationStatus(vars: SetConversationStatusVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetConversationStatusData>>;

/** Generated Node Admin SDK operation action function for the 'MarkConversationRead' Mutation. Allow users to execute without passing in DataConnect. */
export function markConversationRead(dc: DataConnect, vars: MarkConversationReadVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<MarkConversationReadData>>;
/** Generated Node Admin SDK operation action function for the 'MarkConversationRead' Mutation. Allow users to pass in custom DataConnect instances. */
export function markConversationRead(vars: MarkConversationReadVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<MarkConversationReadData>>;

/** Generated Node Admin SDK operation action function for the 'GetConversationForNotices' Query. Allow users to execute without passing in DataConnect. */
export function getConversationForNotices(dc: DataConnect, vars: GetConversationForNoticesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetConversationForNoticesData>>;
/** Generated Node Admin SDK operation action function for the 'GetConversationForNotices' Query. Allow users to pass in custom DataConnect instances. */
export function getConversationForNotices(vars: GetConversationForNoticesVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetConversationForNoticesData>>;

/** Generated Node Admin SDK operation action function for the 'RecordConversationNotice' Mutation. Allow users to execute without passing in DataConnect. */
export function recordConversationNotice(dc: DataConnect, vars: RecordConversationNoticeVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordConversationNoticeData>>;
/** Generated Node Admin SDK operation action function for the 'RecordConversationNotice' Mutation. Allow users to pass in custom DataConnect instances. */
export function recordConversationNotice(vars: RecordConversationNoticeVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<RecordConversationNoticeData>>;

/** Generated Node Admin SDK operation action function for the 'GetConversationEmailsSetting' Query. Allow users to execute without passing in DataConnect. */
export function getConversationEmailsSetting(dc: DataConnect, vars: GetConversationEmailsSettingVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetConversationEmailsSettingData>>;
/** Generated Node Admin SDK operation action function for the 'GetConversationEmailsSetting' Query. Allow users to pass in custom DataConnect instances. */
export function getConversationEmailsSetting(vars: GetConversationEmailsSettingVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<GetConversationEmailsSettingData>>;

/** Generated Node Admin SDK operation action function for the 'SetConversationEmails' Mutation. Allow users to execute without passing in DataConnect. */
export function setConversationEmails(dc: DataConnect, vars: SetConversationEmailsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetConversationEmailsData>>;
/** Generated Node Admin SDK operation action function for the 'SetConversationEmails' Mutation. Allow users to pass in custom DataConnect instances. */
export function setConversationEmails(vars: SetConversationEmailsVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<SetConversationEmailsData>>;

