const { getTool } = require('../tools/simulatedTools');

const ROLE_PERMISSIONS = {
  admin: ['read', 'update', 'send', 'delete'],
  operator: ['read', 'update', 'send'],
  viewer: ['read'],
};

function evaluatePolicy({ caller, toolId, operation, args }) {
  const tool = getTool(toolId);
  if (!tool) return { decision: 'deny', reason: 'Unknown tool' };
  if (!tool.allowedOperations.includes(operation)) {
    return { decision: 'deny', reason: `Operation "${operation}" is not allowed for ${tool.name}` };
  }
  const rolePermissions = ROLE_PERMISSIONS[caller.role] || [];
  if (!rolePermissions.includes(operation)) {
    return { decision: 'deny', reason: `Role "${caller.role}" cannot perform "${operation}"` };
  }
  const { validateArgs } = require('./schema');
  const validation = validateArgs(tool.inputSchema, args);
  if (!validation.valid) {
    return { decision: 'deny', reason: validation.reason };
  }
  if (tool.risk === 'high') {
    return { decision: 'require_approval', reason: `${tool.name} is high risk and requires human approval` };
  }
  if (tool.risk === 'medium' && operation !== 'read') {
    return { decision: 'require_approval', reason: `${tool.name} changes state and requires human approval` };
  }
  return { decision: 'allow', reason: `${tool.name} is allowed by policy` };
}

module.exports = { evaluatePolicy, ROLE_PERMISSIONS };
