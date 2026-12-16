const { queryRef, executeQuery, validateArgsWithOptions, validateArgs, makeMemoryCacheProvider } = require('firebase/data-connect');

const PlatformRole = {
  PLATFORM_ADMIN: "PLATFORM_ADMIN",
  MANAGER: "MANAGER",
  CLIENT: "CLIENT",
}
exports.PlatformRole = PlatformRole;

const WorkspaceRole = {
  MANAGER: "MANAGER",
  CLIENT: "CLIENT",
  WORKSPACE_ADMIN: "WORKSPACE_ADMIN",
}
exports.WorkspaceRole = WorkspaceRole;

const connectorConfig = {
  connector: 'clientportal',
  service: 'ezpath-unified-dev-service',
  location: 'northamerica-northeast1'
};
exports.connectorConfig = connectorConfig;
const dataConnectSettings = {
  cacheSettings: {
    cacheProvider: makeMemoryCacheProvider()
  }
};
exports.dataConnectSettings = dataConnectSettings;

const getMyProfileRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetMyProfile');
}
getMyProfileRef.operationName = 'GetMyProfile';
exports.getMyProfileRef = getMyProfileRef;

exports.getMyProfile = function getMyProfile(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(getMyProfileRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;

const listMyWorkspacesRef = (dc) => {
  const { dc: dcInstance} = validateArgs(connectorConfig, dc, undefined);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'ListMyWorkspaces');
}
listMyWorkspacesRef.operationName = 'ListMyWorkspaces';
exports.listMyWorkspacesRef = listMyWorkspacesRef;

exports.listMyWorkspaces = function listMyWorkspaces(dcOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrOptions, options, undefined,false, false);
  return executeQuery(listMyWorkspacesRef(dcInstance, inputVars), inputOpts && { fetchPolicy: inputOpts.fetchPolicy });
}
;
