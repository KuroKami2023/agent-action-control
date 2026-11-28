const crypto = require('crypto');
const { getTool } = require('../tools/simulatedTools');
const { evaluatePolicy } = require('./policy');
const {
  storeRequest,
  getRequest,
  createApproval,
  getApproval,
  consumeApproval,
  addAudit,
} = require('./approvals');

function newId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

async function submitRequest({ caller, toolId, operation, args }) {
  const requestId = newId('request');
  const request = { requestId, caller, toolId, operation, args: args || {} };
  storeRequest(request);

  const policy = evaluatePolicy({ caller, toolId, operation, args: request.args });
  const tool = getTool(toolId);

  if (policy.decision === 'deny') {
    const audit = addAudit({
      auditId: newId('audit'),
      requestId,
      toolId,
      operation,
      caller: caller.id,
      decision: 'deny',
      reason: policy.reason,
      approvalStatus: 'not_required',
      executionResult: 'blocked',
      timestamp: Date.now(),
    });
    return { requestId, status: 'denied', decision: 'deny', reason: policy.reason, audit };
  }

  if (policy.decision === 'require_approval') {
    const approval = createApproval(request);
    const audit = addAudit({
      auditId: newId('audit'),
      requestId,
      toolId,
      operation,
      caller: caller.id,
      decision: 'require_approval',
      reason: policy.reason,
      approvalStatus: 'pending',
      approvalId: approval.approvalId,
      executionResult: 'pending',
      timestamp: Date.now(),
    });
    return {
      requestId,
      status: 'pending_approval',
      decision: 'require_approval',
      reason: policy.reason,
      approvalId: approval.approvalId,
      expiresAt: approval.expiresAt,
      audit,
    };
  }

  const result = await tool.handler(request.args);
  const audit = addAudit({
    auditId: newId('audit'),
    requestId,
    toolId,
    operation,
    caller: caller.id,
    decision: 'allow',
    reason: policy.reason,
    approvalStatus: 'not_required',
    executionResult: 'executed',
    result,
    timestamp: Date.now(),
  });
  return { requestId, status: 'executed', decision: 'allow', reason: policy.reason, result, audit };
}

async function executeApproved(approvalId, decidedBy) {
  const approval = getApproval(approvalId);
  if (!approval) throw new Error('Unknown approval');
  const request = getRequest(approval.requestId);
  if (!request) throw new Error('Original request not found');
  const tool = getTool(request.toolId);

  try {
    consumeApproval(approvalId, request);
  } catch (error) {
    const audit = addAudit({
      auditId: newId('audit'),
      requestId: request.requestId,
      toolId: request.toolId,
      operation: request.operation,
      caller: request.caller.id,
      decision: 'deny',
      reason: error.message,
      approvalStatus: 'rejected',
      executionResult: 'blocked',
      timestamp: Date.now(),
    });
    return { requestId: request.requestId, status: 'denied', reason: error.message, audit };
  }

  const result = await tool.handler(request.args);
  const audit = addAudit({
    auditId: newId('audit'),
    requestId: request.requestId,
    toolId: request.toolId,
    operation: request.operation,
    caller: request.caller.id,
    decision: 'allow',
    reason: 'Approved by human',
    approvalStatus: 'consumed',
    approvalId,
    executionResult: 'executed',
    result,
    timestamp: Date.now(),
  });
  return { requestId: request.requestId, status: 'executed', reason: 'Approved and executed', result, audit };
}

function rejectApproval(approvalId, decidedBy) {
  const { decideApproval } = require('./approvals');
  const approval = decideApproval(approvalId, 'reject', decidedBy);
  const request = getRequest(approval.requestId);
  const audit = addAudit({
    auditId: newId('audit'),
    requestId: request.requestId,
    toolId: request.toolId,
    operation: request.operation,
    caller: request.caller.id,
    decision: 'deny',
    reason: 'Rejected by human',
    approvalStatus: 'rejected',
    approvalId,
    executionResult: 'blocked',
    timestamp: Date.now(),
  });
  return { approval, audit };
}

function approveApproval(approvalId, decidedBy) {
  const { decideApproval } = require('./approvals');
  const approval = decideApproval(approvalId, 'approve', decidedBy);
  return approval;
}

module.exports = {
  submitRequest,
  executeApproved,
  approveApproval,
  rejectApproval,
};
