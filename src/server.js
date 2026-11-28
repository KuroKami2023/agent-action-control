const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const { listTools } = require('./tools/simulatedTools');
const { submitRequest, executeApproved, approveApproval, rejectApproval } = require('./gateway/gateway');
const { getApproval, getAudits, approvals } = require('./gateway/approvals');

const PORT = process.env.PORT || 3002;
const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');

const callers = [
  { id: 'admin-1', name: 'Admin User', role: 'admin' },
  { id: 'operator-1', name: 'Operator User', role: 'operator' },
  { id: 'viewer-1', name: 'Viewer User', role: 'viewer' },
];

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not found'); return; }
  const ext = path.extname(filePath).toLowerCase();
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  res.writeHead(200, { 'Content-Type': types[ext] || 'text/plain' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url);
  const pathname = parsedUrl.pathname;

  if (pathname === '/api/tools' && req.method === 'GET') return sendJson(res, 200, { tools: listTools() });
  if (pathname === '/api/callers' && req.method === 'GET') return sendJson(res, 200, { callers });

  if (pathname === '/api/request' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const input = JSON.parse(body || '{}');
        const caller = callers.find((item) => item.id === input.callerId);
        if (!caller) throw new Error('Unknown caller');
        const result = await submitRequest({
          caller,
          toolId: input.toolId,
          operation: input.operation,
          args: input.args || {},
        });
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, 500, { error: error.message });
      }
    });
    return;
  }

  if (pathname === '/api/approve' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const input = JSON.parse(body || '{}');
        const approval = approveApproval(input.approvalId, input.decidedBy || 'human');
        sendJson(res, 200, { approval });
      } catch (error) {
        sendJson(res, 500, { error: error.message });
      }
    });
    return;
  }

  if (pathname === '/api/reject' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const input = JSON.parse(body || '{}');
        const result = rejectApproval(input.approvalId, input.decidedBy || 'human');
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, 500, { error: error.message });
      }
    });
    return;
  }

  if (pathname === '/api/execute' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const input = JSON.parse(body || '{}');
        const result = await executeApproved(input.approvalId);
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, 500, { error: error.message });
      }
    });
    return;
  }

  if (pathname === '/api/audits' && req.method === 'GET') {
    return sendJson(res, 200, { audits: getAudits() });
  }

  if (pathname === '/api/approvals' && req.method === 'GET') {
    return sendJson(res, 200, { approvals: Array.from(approvals.values()) });
  }

  const relative = pathname === '/' ? '/index.html' : pathname;
  sendFile(res, path.join(PUBLIC, relative));
});

server.listen(PORT, () => {
  console.log(`Agent Action Control running at http://127.0.0.1:${PORT}`);
});
