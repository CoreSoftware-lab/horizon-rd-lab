console.log("JSON Schema Visualizer prototype loaded");

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderTree(container, obj, indent) {
  indent = indent || 0;
  const pad = '  '.repeat(indent);
  if (obj === null) {
    container.appendChild(document.createTextNode(pad));
    const span = document.createElement('span');
    span.className = 'val';
    span.textContent = 'null';
    container.appendChild(span);
    container.appendChild(document.createTextNode('\n'));
    return;
  }
  if (Array.isArray(obj)) {
    container.appendChild(document.createTextNode(pad + '[\n'));
    obj.forEach((item, i) => {
      container.appendChild(document.createTextNode(pad + '  '));
      const keySpan = document.createElement('span');
      keySpan.className = 'key';
      keySpan.textContent = '[' + i + ']';
      container.appendChild(keySpan);
      container.appendChild(document.createTextNode(': '));
      renderTree(container, item, indent + 1);
      if (i < obj.length - 1) container.appendChild(document.createTextNode(','));
      container.appendChild(document.createTextNode('\n'));
    });
    container.appendChild(document.createTextNode(pad + ']\n'));
    return;
  }
  if (typeof obj === 'object') {
    container.appendChild(document.createTextNode(pad + '{\n'));
    const keys = Object.keys(obj);
    keys.forEach((key, i) => {
      container.appendChild(document.createTextNode(pad + '  '));
      const keySpan = document.createElement('span');
      keySpan.className = 'key';
      keySpan.textContent = '"' + key + '"';
      container.appendChild(keySpan);
      container.appendChild(document.createTextNode(': '));
      renderTree(container, obj[key], indent + 1);
      if (i < keys.length - 1) container.appendChild(document.createTextNode(','));
      container.appendChild(document.createTextNode('\n'));
    });
    container.appendChild(document.createTextNode(pad + '}\n'));
    return;
  }
  container.appendChild(document.createTextNode(pad));
  if (typeof obj === 'string') {
    const span = document.createElement('span');
    span.className = 'val';
    span.textContent = '"' + obj + '"';
    container.appendChild(span);
  } else if (typeof obj === 'boolean') {
    const span = document.createElement('span');
    span.className = 'val';
    span.textContent = obj;
    container.appendChild(span);
  } else if (typeof obj === 'number') {
    const span = document.createElement('span');
    span.className = 'val';
    span.textContent = obj;
    container.appendChild(span);
  } else {
    container.appendChild(document.createTextNode(String(obj)));
  }
  container.appendChild(document.createTextNode('\n'));
}

function validate(instance, schema) {
  const errors = [];
  function check(value, sch, path) {
    path = path || '#';
    if (sch.type) {
      const t = sch.type;
      if (t === 'string' && typeof value !== 'string') {
        errors.push({ path: path, message: 'Expected string, got ' + typeof value });
      }
      if (t === 'number' && typeof value !== 'number') {
        errors.push({ path: path, message: 'Expected number, got ' + typeof value });
      }
      if (t === 'integer' && (!Number.isInteger(value))) {
        errors.push({ path: path, message: 'Expected integer, got ' + typeof value });
      }
      if (t === 'boolean' && typeof value !== 'boolean') {
        errors.push({ path: path, message: 'Expected boolean, got ' + typeof value });
      }
      if (t === 'object' && (typeof value !== 'object' || value === null || Array.isArray(value))) {
        errors.push({ path: path, message: 'Expected object, got ' + (Array.isArray(value) ? 'array' : typeof value) });
      }
      if (t === 'array' && !Array.isArray(value)) {
        errors.push({ path: path, message: 'Expected array, got ' + typeof value });
      }
    }
    if (sch.enum && !sch.enum.includes(value)) {
      errors.push({ path: path, message: 'Value must be one of: ' + sch.enum.join(', ') });
    }
    if (sch.minimum !== undefined && typeof value === 'number' && value < sch.minimum) {
      errors.push({ path: path, message: 'Must be >= ' + sch.minimum });
    }
    if (sch.maximum !== undefined && typeof value === 'number' && value > sch.maximum) {
      errors.push({ path: path, message: 'Must be <= ' + sch.maximum });
    }
    if (sch.minLength !== undefined && typeof value === 'string' && value.length < sch.minLength) {
      errors.push({ path: path, message: 'Minimum length ' + sch.minLength });
    }
    if (sch.maxLength !== undefined && typeof value === 'string' && value.length > sch.maxLength) {
      errors.push({ path: path, message: 'Maximum length ' + sch.maxLength });
    }
    if (sch.required && typeof value === 'object' && value !== null && !Array.isArray(value)) {
      for (const req of sch.required) {
        if (!(req in value)) {
          errors.push({ path: path + '/' + req, message: "Required property '" + req + "' is missing" });
        }
      }
    }
  }
  check(instance, schema);
  return errors;
}

const treeEl = document.getElementById('tree');
const sampleSchema = {
  type: 'object',
  required: ['name', 'email'],
  properties: {
    name: { type: 'string', minLength: 1 },
    email: { type: 'string', format: 'email' },
    age: { type: 'integer', minimum: 0, maximum: 150 },
    tags: { type: 'array', items: { type: 'string' } },
    active: { type: 'boolean' }
  }
};
const sampleInstance = {
  name: 'Ada',
  email: 'ada@example.com',
  age: 30,
  tags: ['js', 'schema'],
  active: true
};

const errors = validate(sampleInstance, sampleSchema);

treeEl.innerHTML = '';
const pre = document.createElement('pre');
renderTree(pre, sampleInstance);
treeEl.appendChild(pre);

if (errors.length) {
  const errDiv = document.createElement('div');
  errDiv.textContent = 'Validation errors: ' + errors.map(e => e.path + ': ' + e.message).join('; ');
  errDiv.style.color = 'crimson';
  treeEl.parentNode.insertBefore(errDiv, treeEl.nextSibling);
}
