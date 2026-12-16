const { validateAdminArgs } = require('firebase-admin/data-connect');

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

