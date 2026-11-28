function validateArgs(schema, args) {
  if (!schema || typeof schema !== 'object') return { valid: true };
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    return { valid: false, reason: 'Arguments must be an object' };
  }
  const required = Array.isArray(schema.required) ? schema.required : [];
  for (const field of required) {
    if (args[field] === undefined || args[field] === null || args[field] === '') {
      return { valid: false, reason: `Missing required field: ${field}` };
    }
  }
  const properties = schema.properties || {};
  for (const [field, definition] of Object.entries(properties)) {
    if (args[field] === undefined) continue;
    const type = definition.type;
    if (type && !matchesType(args[field], type)) {
      return { valid: false, reason: `Field ${field} must be a ${type}` };
    }
  }
  return { valid: true };
}

function matchesType(value, type) {
  if (type === 'string') return typeof value === 'string';
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'boolean') return typeof value === 'boolean';
  if (type === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
  if (type === 'array') return Array.isArray(value);
  return true;
}

module.exports = { validateArgs };
