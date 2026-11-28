const crypto = require('crypto');
const { sha256 } = require('../tools/simulatedTools');

const approvals = new Map();
const requests = new Map();
const audits = [];

function requestHash(request) {
  return sha256(JSON.stringify({
    callerId: request.caller.id,
    toolId: request.toolId,
    operation: request.operation,
    args: request.args,
  }));
}

function createApproval(request) {
  const approval = {
    approvalId: `approval-${approvals.size + 1}`,
    requestId: request.requestId,
    hash: requestHash(request),
    status: 'pending',
    createdAt: Date.now(),
    expiresAt: Date.now() + 5 * 60 * 1000,
    decidedBy: null,
    decidedAt: null,
  };
  approvals.set(approval.approvalId, approval);
  return approval;
}

function getApproval(id) {
  return approvals.get(id);
}

function decideApproval(approvalId, decision, decidedBy) {
  const approval = approvals.get(approvalId);
  if (!approval) throw new Error('Unknown approval');
  if (approval.status !== 'pending') throw new Error('Approval is no longer pending');
  if (Date.now() > approval.expiresAt) {
    approval.status = 'expired';
    throw new Error('Approval has expired');
  }
  approval.status = decision === 'approve' ? 'approved' : 'rejected';
  approval.decidedBy = decidedBy || 'human';
  approval.decidedAt = Date.now();
  return approval;
}

function consumeApproval(approvalId, request) {
  const approval = approvals.get(approvalId);
  if (!approval) throw new Error('Unknown approval');
  if (approval.status !== 'approved') throw new Error('Approval has not been approved');
  if (Date.now() > approval.expiresAt) {
    approval.status = 'expired';
    throw new Error('Approval has expired');
  }
  if (approval.consumed) throw new Error('Approval has already been used');
  if (approval.hash !== requestHash(request)) throw new Error('Request was modified after approval');
  approval.consumed = true;
  approval.status = 'consumed';
  return approval;
}

function storeRequest(request) {
  requests.set(request.requestId, request);
}

function getRequest(id) {
  return requests.get(id);
}

function addAudit(record) {
  audits.push(record);
  return record;
}

function getAudits() {
  return [...audits];
}

module.exports = {
  approvals,
  requests,
  audits,
  createApproval,
  getApproval,
  decideApproval,
  consumeApproval,
  storeRequest,
  getRequest,
  addAudit,
  getAudits,
  requestHash,
};
