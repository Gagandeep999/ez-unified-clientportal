const { validateAdminArgs } = require('firebase-admin/data-connect');

const AccessRequestStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  DECLINED: "DECLINED",
  CANCELLED: "CANCELLED",
}
exports.AccessRequestStatus = AccessRequestStatus;

const BusinessType = {
  CORPORATION: "CORPORATION",
  SOLE_PROPRIETORSHIP: "SOLE_PROPRIETORSHIP",
  PARTNERSHIP: "PARTNERSHIP",
  RENTAL_PROPERTY: "RENTAL_PROPERTY",
}
exports.BusinessType = BusinessType;

const CompanyRoleType = {
  SHAREHOLDER: "SHAREHOLDER",
  DIRECTOR: "DIRECTOR",
  OFFICER: "OFFICER",
  SIGNING_AUTHORITY: "SIGNING_AUTHORITY",
  PARTNER: "PARTNER",
}
exports.CompanyRoleType = CompanyRoleType;

const ConversationMessageKind = {
  MESSAGE: "MESSAGE",
  INTERNAL_NOTE: "INTERNAL_NOTE",
}
exports.ConversationMessageKind = ConversationMessageKind;

const ConversationStatus = {
  OPEN: "OPEN",
  WAITING_ON_CLIENT: "WAITING_ON_CLIENT",
  CLOSED: "CLOSED",
}
exports.ConversationStatus = ConversationStatus;

const DocumentCategory = {
  BANK_STATEMENT: "BANK_STATEMENT",
  GST_QST_RETURN: "GST_QST_RETURN",
  ANNUAL_RETURN: "ANNUAL_RETURN",
  CORPORATE_TAX: "CORPORATE_TAX",
  FINANCIAL_STATEMENT: "FINANCIAL_STATEMENT",
  INVOICE_RECEIPT: "INVOICE_RECEIPT",
  SALES_RECEIPT: "SALES_RECEIPT",
  EXPENSE_RECEIPT: "EXPENSE_RECEIPT",
  PAYROLL: "PAYROLL",
  LEGAL_REGISTRATION: "LEGAL_REGISTRATION",
  CONTRACT: "CONTRACT",
  TAX_SLIP: "TAX_SLIP",
  RECEIPT_DEDUCTION: "RECEIPT_DEDUCTION",
  NOTICE_OF_ASSESSMENT: "NOTICE_OF_ASSESSMENT",
  RETURN_SUMMARY: "RETURN_SUMMARY",
  PERSONAL_DOCUMENT: "PERSONAL_DOCUMENT",
  GOVERNMENT_NOTICE: "GOVERNMENT_NOTICE",
  SIGNED_DOCUMENT: "SIGNED_DOCUMENT",
  OTHER: "OTHER",
}
exports.DocumentCategory = DocumentCategory;

const DocumentState = {
  TO_REVIEW: "TO_REVIEW",
  FILED: "FILED",
}
exports.DocumentState = DocumentState;

const DocumentVisibility = {
  CLIENT_VISIBLE: "CLIENT_VISIBLE",
  INTERNAL: "INTERNAL",
}
exports.DocumentVisibility = DocumentVisibility;

const FilingFrequency = {
  MONTHLY: "MONTHLY",
  QUARTERLY: "QUARTERLY",
  ANNUAL: "ANNUAL",
  ONE_TIME: "ONE_TIME",
}
exports.FilingFrequency = FilingFrequency;

const FilingOutcome = {
  FILED: "FILED",
  NIL_RETURN: "NIL_RETURN",
  NOT_REQUIRED: "NOT_REQUIRED",
}
exports.FilingOutcome = FilingOutcome;

const FilingWorkStatus = {
  NOT_STARTED: "NOT_STARTED",
  WAITING_ON_CLIENT: "WAITING_ON_CLIENT",
  IN_PROGRESS: "IN_PROGRESS",
  READY_TO_FILE: "READY_TO_FILE",
}
exports.FilingWorkStatus = FilingWorkStatus;

const MemberAccess = {
  FULL: "FULL",
  VIEW_UPLOAD: "VIEW_UPLOAD",
  UPLOAD_ONLY: "UPLOAD_ONLY",
}
exports.MemberAccess = MemberAccess;

const PersonRelationship = {
  PRIMARY: "PRIMARY",
  SPOUSE: "SPOUSE",
  DEPENDANT: "DEPENDANT",
  OTHER: "OTHER",
}
exports.PersonRelationship = PersonRelationship;

const PlatformRole = {
  PLATFORM_ADMIN: "PLATFORM_ADMIN",
  MANAGER: "MANAGER",
  CLIENT: "CLIENT",
}
exports.PlatformRole = PlatformRole;

const WorkspaceInvitationStatus = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  REVOKED: "REVOKED",
  EXPIRED: "EXPIRED",
}
exports.WorkspaceInvitationStatus = WorkspaceInvitationStatus;

const WorkspaceRole = {
  MANAGER: "MANAGER",
  CLIENT: "CLIENT",
  WORKSPACE_ADMIN: "WORKSPACE_ADMIN",
}
exports.WorkspaceRole = WorkspaceRole;

const connectorConfig = {
  connector: 'clientportal-admin',
  serviceId: 'ezpath-unified-dev-service',
  location: 'northamerica-northeast1'
};
exports.connectorConfig = connectorConfig;

function listPlatformAdmins(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListPlatformAdmins', undefined, inputOpts);
}
exports.listPlatformAdmins = listPlatformAdmins;

function bootstrapPlatformAdmin(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('BootstrapPlatformAdmin', inputVars, inputOpts);
}
exports.bootstrapPlatformAdmin = bootstrapPlatformAdmin;

function getUserProfileForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetUserProfileForServer', inputVars, inputOpts);
}
exports.getUserProfileForServer = getUserProfileForServer;

function getUserProfileByEmailForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetUserProfileByEmailForServer', inputVars, inputOpts);
}
exports.getUserProfileByEmailForServer = getUserProfileByEmailForServer;

function getWorkspaceByCodeForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetWorkspaceByCodeForServer', inputVars, inputOpts);
}
exports.getWorkspaceByCodeForServer = getWorkspaceByCodeForServer;

function getWorkspaceForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetWorkspaceForServer', inputVars, inputOpts);
}
exports.getWorkspaceForServer = getWorkspaceForServer;

function adminListWorkspaces(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListWorkspaces', undefined, inputOpts);
}
exports.adminListWorkspaces = adminListWorkspaces;

function getInvitationForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetInvitationForServer', inputVars, inputOpts);
}
exports.getInvitationForServer = getInvitationForServer;

function createClientUserProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateClientUserProfile', inputVars, inputOpts);
}
exports.createClientUserProfile = createClientUserProfile;

function createClientWorkspace(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateClientWorkspace', inputVars, inputOpts);
}
exports.createClientWorkspace = createClientWorkspace;

function reissueWorkspaceInvitation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('ReissueWorkspaceInvitation', inputVars, inputOpts);
}
exports.reissueWorkspaceInvitation = reissueWorkspaceInvitation;

function acceptWorkspaceInvitation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AcceptWorkspaceInvitation', inputVars, inputOpts);
}
exports.acceptWorkspaceInvitation = acceptWorkspaceInvitation;

function getMembershipForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetMembershipForServer', inputVars, inputOpts);
}
exports.getMembershipForServer = getMembershipForServer;

function cancelWorkspaceInvitation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CancelWorkspaceInvitation', inputVars, inputOpts);
}
exports.cancelWorkspaceInvitation = cancelWorkspaceInvitation;

function replaceWorkspaceInvitation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('ReplaceWorkspaceInvitation', inputVars, inputOpts);
}
exports.replaceWorkspaceInvitation = replaceWorkspaceInvitation;

function getWorkspaceMembersForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetWorkspaceMembersForServer', inputVars, inputOpts);
}
exports.getWorkspaceMembersForServer = getWorkspaceMembersForServer;

function listUserMembershipsForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListUserMembershipsForServer', inputVars, inputOpts);
}
exports.listUserMembershipsForServer = listUserMembershipsForServer;

function deleteUnactivatedWorkspace(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteUnactivatedWorkspace', inputVars, inputOpts);
}
exports.deleteUnactivatedWorkspace = deleteUnactivatedWorkspace;

function deleteUnusedClientProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteUnusedClientProfile', inputVars, inputOpts);
}
exports.deleteUnusedClientProfile = deleteUnusedClientProfile;

function setClientAccountActive(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('SetClientAccountActive', inputVars, inputOpts);
}
exports.setClientAccountActive = setClientAccountActive;

function adminGetWorkspaceDetail(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminGetWorkspaceDetail', inputVars, inputOpts);
}
exports.adminGetWorkspaceDetail = adminGetWorkspaceDetail;

function clientGetWorkspaceDetail(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ClientGetWorkspaceDetail', inputVars, inputOpts);
}
exports.clientGetWorkspaceDetail = clientGetWorkspaceDetail;

function getPersonForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetPersonForServer', inputVars, inputOpts);
}
exports.getPersonForServer = getPersonForServer;

function getCompanyForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetCompanyForServer', inputVars, inputOpts);
}
exports.getCompanyForServer = getCompanyForServer;

function getRegistrationForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetRegistrationForServer', inputVars, inputOpts);
}
exports.getRegistrationForServer = getRegistrationForServer;

function getAuthorizationForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetAuthorizationForServer', inputVars, inputOpts);
}
exports.getAuthorizationForServer = getAuthorizationForServer;

function updateWorkspaceProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateWorkspaceProfile', inputVars, inputOpts);
}
exports.updateWorkspaceProfile = updateWorkspaceProfile;

function createPerson(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreatePerson', inputVars, inputOpts);
}
exports.createPerson = createPerson;

function updatePerson(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdatePerson', inputVars, inputOpts);
}
exports.updatePerson = updatePerson;

function deletePerson(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeletePerson', inputVars, inputOpts);
}
exports.deletePerson = deletePerson;

function createCompany(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateCompany', inputVars, inputOpts);
}
exports.createCompany = createCompany;

function updateCompany(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateCompany', inputVars, inputOpts);
}
exports.updateCompany = updateCompany;

function deleteCompany(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteCompany', inputVars, inputOpts);
}
exports.deleteCompany = deleteCompany;

function createRegistration(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateRegistration', inputVars, inputOpts);
}
exports.createRegistration = createRegistration;

function updateRegistration(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateRegistration', inputVars, inputOpts);
}
exports.updateRegistration = updateRegistration;

function deleteRegistration(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteRegistration', inputVars, inputOpts);
}
exports.deleteRegistration = deleteRegistration;

function createAuthorization(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateAuthorization', inputVars, inputOpts);
}
exports.createAuthorization = createAuthorization;

function updateAuthorization(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateAuthorization', inputVars, inputOpts);
}
exports.updateAuthorization = updateAuthorization;

function deleteAuthorization(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteAuthorization', inputVars, inputOpts);
}
exports.deleteAuthorization = deleteAuthorization;

function insertWorkspaceDocument(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('InsertWorkspaceDocument', inputVars, inputOpts);
}
exports.insertWorkspaceDocument = insertWorkspaceDocument;

function adminListWorkspaceDocuments(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListWorkspaceDocuments', inputVars, inputOpts);
}
exports.adminListWorkspaceDocuments = adminListWorkspaceDocuments;

function clientListWorkspaceDocuments(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ClientListWorkspaceDocuments', inputVars, inputOpts);
}
exports.clientListWorkspaceDocuments = clientListWorkspaceDocuments;

function getDocumentForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetDocumentForServer', inputVars, inputOpts);
}
exports.getDocumentForServer = getDocumentForServer;

function deactivateWorkspaceDocument(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeactivateWorkspaceDocument', inputVars, inputOpts);
}
exports.deactivateWorkspaceDocument = deactivateWorkspaceDocument;

function recordAuditEvent(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('RecordAuditEvent', inputVars, inputOpts);
}
exports.recordAuditEvent = recordAuditEvent;

function adminListDocumentsToReview(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListDocumentsToReview', undefined, inputOpts);
}
exports.adminListDocumentsToReview = adminListDocumentsToReview;

function fileWorkspaceDocument(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('FileWorkspaceDocument', inputVars, inputOpts);
}
exports.fileWorkspaceDocument = fileWorkspaceDocument;

function insertFiledWorkspaceDocument(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('InsertFiledWorkspaceDocument', inputVars, inputOpts);
}
exports.insertFiledWorkspaceDocument = insertFiledWorkspaceDocument;

function listDocumentsForExport(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListDocumentsForExport', inputVars, inputOpts);
}
exports.listDocumentsForExport = listDocumentsForExport;

function replaceWorkspaceContact(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('ReplaceWorkspaceContact', inputVars, inputOpts);
}
exports.replaceWorkspaceContact = replaceWorkspaceContact;

function adminListOpenFilings(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListOpenFilings', undefined, inputOpts);
}
exports.adminListOpenFilings = adminListOpenFilings;

function getFilingObligationForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetFilingObligationForServer', inputVars, inputOpts);
}
exports.getFilingObligationForServer = getFilingObligationForServer;

function getFilingPeriodForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetFilingPeriodForServer', inputVars, inputOpts);
}
exports.getFilingPeriodForServer = getFilingPeriodForServer;

function createFilingObligation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateFilingObligation', inputVars, inputOpts);
}
exports.createFilingObligation = createFilingObligation;

function updateFilingObligation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateFilingObligation', inputVars, inputOpts);
}
exports.updateFilingObligation = updateFilingObligation;

function setFilingWorkStatus(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('SetFilingWorkStatus', inputVars, inputOpts);
}
exports.setFilingWorkStatus = setFilingWorkStatus;

function deleteFilingObligation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteFilingObligation', inputVars, inputOpts);
}
exports.deleteFilingObligation = deleteFilingObligation;

function recordFilingPeriod(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('RecordFilingPeriod', inputVars, inputOpts);
}
exports.recordFilingPeriod = recordFilingPeriod;

function undoFilingPeriod(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UndoFilingPeriod', inputVars, inputOpts);
}
exports.undoFilingPeriod = undoFilingPeriod;

function getClientNoteForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetClientNoteForServer', inputVars, inputOpts);
}
exports.getClientNoteForServer = getClientNoteForServer;

function adminListOpenFollowUps(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListOpenFollowUps', undefined, inputOpts);
}
exports.adminListOpenFollowUps = adminListOpenFollowUps;

function createClientNote(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateClientNote', inputVars, inputOpts);
}
exports.createClientNote = createClientNote;

function updateClientNote(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateClientNote', inputVars, inputOpts);
}
exports.updateClientNote = updateClientNote;

function setClientNoteDone(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('SetClientNoteDone', inputVars, inputOpts);
}
exports.setClientNoteDone = setClientNoteDone;

function deleteClientNote(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteClientNote', inputVars, inputOpts);
}
exports.deleteClientNote = deleteClientNote;

function adminListLearningEntries(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListLearningEntries', undefined, inputOpts);
}
exports.adminListLearningEntries = adminListLearningEntries;

function getLearningEntryForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetLearningEntryForServer', inputVars, inputOpts);
}
exports.getLearningEntryForServer = getLearningEntryForServer;

function createLearningEntry(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateLearningEntry', inputVars, inputOpts);
}
exports.createLearningEntry = createLearningEntry;

function updateLearningEntry(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateLearningEntry', inputVars, inputOpts);
}
exports.updateLearningEntry = updateLearningEntry;

function deleteLearningEntry(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteLearningEntry', inputVars, inputOpts);
}
exports.deleteLearningEntry = deleteLearningEntry;

function getCredentialForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetCredentialForServer', inputVars, inputOpts);
}
exports.getCredentialForServer = getCredentialForServer;

function createCredential(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateCredential', inputVars, inputOpts);
}
exports.createCredential = createCredential;

function updateCredential(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateCredential', inputVars, inputOpts);
}
exports.updateCredential = updateCredential;

function deleteCredential(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteCredential', inputVars, inputOpts);
}
exports.deleteCredential = deleteCredential;

function recordCredentialReveal(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('RecordCredentialReveal', inputVars, inputOpts);
}
exports.recordCredentialReveal = recordCredentialReveal;

function getPersonPiiForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetPersonPiiForServer', inputVars, inputOpts);
}
exports.getPersonPiiForServer = getPersonPiiForServer;

function setPersonPii(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('SetPersonPii', inputVars, inputOpts);
}
exports.setPersonPii = setPersonPii;

function listWorkspaceMembersForClient(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListWorkspaceMembersForClient', inputVars, inputOpts);
}
exports.listWorkspaceMembersForClient = listWorkspaceMembersForClient;

function adminListPendingAccessRequests(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListPendingAccessRequests', undefined, inputOpts);
}
exports.adminListPendingAccessRequests = adminListPendingAccessRequests;

function getAccessRequestForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetAccessRequestForServer', inputVars, inputOpts);
}
exports.getAccessRequestForServer = getAccessRequestForServer;

function createAccessRequest(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateAccessRequest', inputVars, inputOpts);
}
exports.createAccessRequest = createAccessRequest;

function closeAccessRequest(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CloseAccessRequest', inputVars, inputOpts);
}
exports.closeAccessRequest = closeAccessRequest;

function approveAccessRequest(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('ApproveAccessRequest', inputVars, inputOpts);
}
exports.approveAccessRequest = approveAccessRequest;

function updateWorkspaceMember(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateWorkspaceMember', inputVars, inputOpts);
}
exports.updateWorkspaceMember = updateWorkspaceMember;

function revokeMemberInvitations(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('RevokeMemberInvitations', inputVars, inputOpts);
}
exports.revokeMemberInvitations = revokeMemberInvitations;

function adminListWorkspaceAuditEvents(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListWorkspaceAuditEvents', inputVars, inputOpts);
}
exports.adminListWorkspaceAuditEvents = adminListWorkspaceAuditEvents;

function adminListAuditEvents(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, false);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListAuditEvents', inputVars, inputOpts);
}
exports.adminListAuditEvents = adminListAuditEvents;

function listStaff(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListStaff', undefined, inputOpts);
}
exports.listStaff = listStaff;

function listStaffAssignmentsForUser(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListStaffAssignmentsForUser', inputVars, inputOpts);
}
exports.listStaffAssignmentsForUser = listStaffAssignmentsForUser;

function getStaffAssignment(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetStaffAssignment', inputVars, inputOpts);
}
exports.getStaffAssignment = getStaffAssignment;

function createStaffUserProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateStaffUserProfile', inputVars, inputOpts);
}
exports.createStaffUserProfile = createStaffUserProfile;

function updateStaffProfile(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateStaffProfile', inputVars, inputOpts);
}
exports.updateStaffProfile = updateStaffProfile;

function markStaffJoined(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('MarkStaffJoined', inputVars, inputOpts);
}
exports.markStaffJoined = markStaffJoined;

function addStaffAssignment(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AddStaffAssignment', inputVars, inputOpts);
}
exports.addStaffAssignment = addStaffAssignment;

function removeStaffAssignment(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('RemoveStaffAssignment', inputVars, inputOpts);
}
exports.removeStaffAssignment = removeStaffAssignment;

function listStatementFormats(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListStatementFormats', undefined, inputOpts);
}
exports.listStatementFormats = listStatementFormats;

function createStatementFormat(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateStatementFormat', inputVars, inputOpts);
}
exports.createStatementFormat = createStatementFormat;

function updateStatementFormat(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateStatementFormat', inputVars, inputOpts);
}
exports.updateStatementFormat = updateStatementFormat;

function listCategorySets(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListCategorySets', undefined, inputOpts);
}
exports.listCategorySets = listCategorySets;

function getCategorySet(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetCategorySet', inputVars, inputOpts);
}
exports.getCategorySet = getCategorySet;

function upsertCategorySet(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpsertCategorySet', inputVars, inputOpts);
}
exports.upsertCategorySet = upsertCategorySet;

function getLedgerBook(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetLedgerBook', inputVars, inputOpts);
}
exports.getLedgerBook = getLedgerBook;

function listLedgerFingerprints(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListLedgerFingerprints', inputVars, inputOpts);
}
exports.listLedgerFingerprints = listLedgerFingerprints;

function listLedgerRulesForImport(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListLedgerRulesForImport', inputVars, inputOpts);
}
exports.listLedgerRulesForImport = listLedgerRulesForImport;

function getLedgerCategoryForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetLedgerCategoryForServer', inputVars, inputOpts);
}
exports.getLedgerCategoryForServer = getLedgerCategoryForServer;

function updateLedgerCategory(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateLedgerCategory', inputVars, inputOpts);
}
exports.updateLedgerCategory = updateLedgerCategory;

function deleteLedgerCategory(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteLedgerCategory', inputVars, inputOpts);
}
exports.deleteLedgerCategory = deleteLedgerCategory;

function createLedgerRule(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateLedgerRule', inputVars, inputOpts);
}
exports.createLedgerRule = createLedgerRule;

function getLedgerRuleForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetLedgerRuleForServer', inputVars, inputOpts);
}
exports.getLedgerRuleForServer = getLedgerRuleForServer;

function deleteLedgerRule(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteLedgerRule', inputVars, inputOpts);
}
exports.deleteLedgerRule = deleteLedgerRule;

function getLedgerImportForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetLedgerImportForServer', inputVars, inputOpts);
}
exports.getLedgerImportForServer = getLedgerImportForServer;

function deleteLedgerImport(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteLedgerImport', inputVars, inputOpts);
}
exports.deleteLedgerImport = deleteLedgerImport;

function getLedgerTransactionsForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetLedgerTransactionsForServer', inputVars, inputOpts);
}
exports.getLedgerTransactionsForServer = getLedgerTransactionsForServer;

function updateLedgerTransactionDetails(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateLedgerTransactionDetails', inputVars, inputOpts);
}
exports.updateLedgerTransactionDetails = updateLedgerTransactionDetails;

function deleteLedgerTransactions(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteLedgerTransactions', inputVars, inputOpts);
}
exports.deleteLedgerTransactions = deleteLedgerTransactions;

function setWorkspaceStatus(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('SetWorkspaceStatus', inputVars, inputOpts);
}
exports.setWorkspaceStatus = setWorkspaceStatus;

function getCompanyRoleForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetCompanyRoleForServer', inputVars, inputOpts);
}
exports.getCompanyRoleForServer = getCompanyRoleForServer;

function createCompanyRole(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateCompanyRole', inputVars, inputOpts);
}
exports.createCompanyRole = createCompanyRole;

function updateCompanyRole(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('UpdateCompanyRole', inputVars, inputOpts);
}
exports.updateCompanyRole = updateCompanyRole;

function deleteCompanyRole(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('DeleteCompanyRole', inputVars, inputOpts);
}
exports.deleteCompanyRole = deleteCompanyRole;

function clientListSharedNotes(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ClientListSharedNotes', inputVars, inputOpts);
}
exports.clientListSharedNotes = clientListSharedNotes;

function adminInviteMember(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AdminInviteMember', inputVars, inputOpts);
}
exports.adminInviteMember = adminInviteMember;

function adminGetAuditSubjects(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminGetAuditSubjects', inputVars, inputOpts);
}
exports.adminGetAuditSubjects = adminGetAuditSubjects;

function listWorkspaceConversations(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListWorkspaceConversations', inputVars, inputOpts);
}
exports.listWorkspaceConversations = listWorkspaceConversations;

function adminListInboxConversations(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListInboxConversations', inputVars, inputOpts);
}
exports.adminListInboxConversations = adminListInboxConversations;

function getConversationForServer(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetConversationForServer', inputVars, inputOpts);
}
exports.getConversationForServer = getConversationForServer;

function adminListConversationMessages(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('AdminListConversationMessages', inputVars, inputOpts);
}
exports.adminListConversationMessages = adminListConversationMessages;

function clientListConversationMessages(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ClientListConversationMessages', inputVars, inputOpts);
}
exports.clientListConversationMessages = clientListConversationMessages;

function createConversation(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateConversation', inputVars, inputOpts);
}
exports.createConversation = createConversation;

function addConversationMessage(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AddConversationMessage', inputVars, inputOpts);
}
exports.addConversationMessage = addConversationMessage;

function addConversationInternalNote(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AddConversationInternalNote', inputVars, inputOpts);
}
exports.addConversationInternalNote = addConversationInternalNote;

function setConversationStatus(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('SetConversationStatus', inputVars, inputOpts);
}
exports.setConversationStatus = setConversationStatus;

function markConversationRead(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('MarkConversationRead', inputVars, inputOpts);
}
exports.markConversationRead = markConversationRead;

function getConversationForNotices(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetConversationForNotices', inputVars, inputOpts);
}
exports.getConversationForNotices = getConversationForNotices;

function recordConversationNotice(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('RecordConversationNotice', inputVars, inputOpts);
}
exports.recordConversationNotice = recordConversationNotice;

function getConversationEmailsSetting(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('GetConversationEmailsSetting', inputVars, inputOpts);
}
exports.getConversationEmailsSetting = getConversationEmailsSetting;

function setConversationEmails(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('SetConversationEmails', inputVars, inputOpts);
}
exports.setConversationEmails = setConversationEmails;

