const { validateAdminArgs } = require('firebase-admin/data-connect');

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

