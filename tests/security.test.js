const { test } = require('node:test');
const assert = require('node:assert/strict');
const { submitRequest, executeApproved } = require('../src/gateway/gateway');
const { approveApproval } = require('../src/gateway/gateway');

test('viewer cannot delete a file', async () => {
  const result = await submitRequest({
    caller: { id: 'viewer-1', name: 'Viewer', role: 'viewer' },
    toolId: 'delete-file',
    operation: 'delete',
    args: { path: '/tmp/file.txt' },
  });
  assert.equal(result.status, 'denied');
});

test('malformed request is rejected', async () => {
  const result = await submitRequest({
    caller: { id: 'admin-1', name: 'Admin', role: 'admin' },
    toolId: 'send-email',
    operation: 'send',
    args: { to: 'a@example.com' },
  });
  assert.equal(result.status, 'denied');
});

test('high-risk request requires approval and executes once', async () => {
  const pending = await submitRequest({
    caller: { id: 'admin-1', name: 'Admin', role: 'admin' },
    toolId: 'delete-file',
    operation: 'delete',
    args: { path: '/tmp/file.txt' },
  });
  assert.equal(pending.status, 'pending_approval');
  approveApproval(pending.approvalId, 'human');
  const first = await executeApproved(pending.approvalId);
  assert.equal(first.status, 'executed');
  const second = await executeApproved(pending.approvalId);
  assert.equal(second.status, 'denied');
});

test('modified request cannot use an approved approval', async () => {
  const pending = await submitRequest({
    caller: { id: 'admin-1', name: 'Admin', role: 'admin' },
    toolId: 'delete-file',
    operation: 'delete',
    args: { path: '/tmp/original.txt' },
  });
  approveApproval(pending.approvalId, 'human');
  const { consumeApproval } = require('../src/gateway/approvals');
  const { getRequest } = require('../src/gateway/approvals');
  const request = getRequest(pending.requestId);
  request.args.path = '/tmp/changed.txt';
  const result = await executeApproved(pending.approvalId);
  assert.equal(result.status, 'denied');
});
