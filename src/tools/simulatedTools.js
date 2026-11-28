const crypto = require('crypto');

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

const tools = new Map();

function registerTool(tool) {
  tools.set(tool.id, tool);
}

function getTool(id) {
  return tools.get(id);
}

function listTools() {
  return [...tools.values()].map((tool) => ({
    id: tool.id,
    name: tool.name,
    description: tool.description,
    allowedOperations: tool.allowedOperations,
    risk: tool.risk,
    inputSchema: tool.inputSchema,
  }));
}

const simulatedTools = [
  {
    id: 'read-document',
    name: 'Read document',
    description: 'Read a sample document from the knowledge base.',
    allowedOperations: ['read'],
    risk: 'low',
    inputSchema: {
      required: ['documentId'],
      properties: { documentId: { type: 'string' } },
    },
    handler: async (args) => ({
      documentId: args.documentId,
      title: 'Sample policy document',
      content: 'This is simulated document content. No real file was read.',
    }),
  },
  {
    id: 'update-record',
    name: 'Update record',
    description: 'Update a simulated customer record.',
    allowedOperations: ['update'],
    risk: 'medium',
    inputSchema: {
      required: ['recordId', 'status'],
      properties: {
        recordId: { type: 'string' },
        status: { type: 'string' },
      },
    },
    handler: async (args) => ({
      recordId: args.recordId,
      status: args.status,
      result: 'Simulated record updated. No production data was changed.',
    }),
  },
  {
    id: 'send-email',
    name: 'Send email',
    description: 'Send a simulated email notification.',
    allowedOperations: ['send'],
    risk: 'medium',
    inputSchema: {
      required: ['to', 'subject'],
      properties: {
        to: { type: 'string' },
        subject: { type: 'string' },
        body: { type: 'string' },
      },
    },
    handler: async (args) => ({
      to: args.to,
      subject: args.subject,
      result: 'Simulated email queued. No real email was sent.',
    }),
  },
  {
    id: 'delete-file',
    name: 'Delete file',
    description: 'Delete a simulated file.',
    allowedOperations: ['delete'],
    risk: 'high',
    inputSchema: {
      required: ['path'],
      properties: { path: { type: 'string' } },
    },
    handler: async (args) => ({
      path: args.path,
      result: 'Simulated file deleted. No real file was removed.',
    }),
  },
];

for (const tool of simulatedTools) registerTool(tool);

module.exports = { tools, registerTool, getTool, listTools, sha256 };
