(function () {
  const jsonInput = document.getElementById('json-input');
  const schemaInput = document.getElementById('schema-input');
  const validateBtn = document.getElementById('validate-btn');
  const output = document.getElementById('output');
  const validBadge = document.getElementById('valid-badge');
  const errorsEl = document.getElementById('errors');
  const treeEl = document.getElementById('tree');

  // Minimal zero-dependency JSON Schema validator (draft-07 subset)
  function validate(instance, schema, path, errors) {
    path = path || '#';
    errors = errors || [];

    if (schema.type) {
      const t = schema.type;
      if (t === 'string' && typeof instance !== 'string') {
        errors.push({ path, message: `Expected string, got ${typeof instance}` });
      }
      if (t === 'number' && typeof instance !== 'number') {
        errors.push({ path, message: `Expected number, got ${typeof instance}` });
      }
      if (t === 'integer' && (!Number.isInteger(instance))) {
        errors.push({ path, message: `Expected integer, got ${typeof instance}` });
      }
      if (t === 'boolean' && typeof instance !== 'boolean') {
        errors.push({ path, message: `Expected boolean, got ${typeof instance}` });
      }
      if (t === 'object' && (typeof instance !== 'object' || instance === null || Array.isArray(instance))) {
        errors.push({ path, message: `Expected object, got ${Array.isArray(instance) ? 'array' : typeof instance}` });
      }
      if (t === 'array' && !Array.isArray(instance)) {
        errors.push({ path, message: `Expected array, got ${typeof instance}` });
      }
    }

    if (schema.enum && !schema.enum.includes(instance)) {
      errors.push({ path, message: `Value must be one of: ${schema.enum.join(', ')}` });
    }

    if (schema.minimum !== undefined && typeof instance === 'number' && instance < schema.minimum) {
      errors.push({ path, message: `Must be >= ${schema.minimum}` });
    }
    if (schema.maximum !== undefined && typeof instance === 'number' && instance > schema.maximum) {
      errors.push({ path, message: `Must be <= ${schema.maximum}` });
    }

    if (schema.minLength !== undefined && typeof instance === 'string' && instance.length < schema.minLength) {
      errors.push({ path, message: `Minimum length ${schema.minLength}` });
    }
    if (schema.maxLength !== undefined && typeof instance === 'string' && instance.length > schema.maxLength) {
      errors.push({ path, message: `Maximum length ${schema.maxLength}` });
    }

    if (schema.required && typeof instance === 'object' && instance !== null && !Array.isArray(instance)) {
      for (const req of schema.required) {
        if (!(req in instance)) {
          errors.push({ path: path + '/' + req, message: `Required property '${req}' is missing` });
        }
      }
    }

    if (schema.properties && typeof instance === 'object' && instance !== null && !Array.isArray(instance)) {
      for (const [key, subSchema] of Object.entries(schema.properties)) {
        if (key in instance) {
          validate(instance[key], subSchema, path + '/' + key, errors);
        }
      }
    }

    if (schema.items && Array.isArray(instance)) {
      instance.forEach((item, i) => {
        validate(item, schema.items, path + '/' + i, errors);
      });
    }

    return errors;
  }

  function renderTree(obj, indent) {
    indent = indent || 0;
    const pad = '  '.repeat(indent);
    if (obj === null) return `${pad}<span class="val">null</span>`;
    if (Array.isArray(obj)) {
      let html = `${pad}[\n`;
      obj.forEach((item, i) => {
        html += `${pad}  <span class="key">[${i}]</span>: ${renderTree(item, indent + 1)}`;
        if (i < obj.length - 1) html += ',';
        html += '\n';
      });
      html += `${pad}]`;
      return html;
    }
    if (typeof obj === 'object') {
      let html = `${pad}{\n`;
      const keys = Object.keys(obj);
      keys.forEach((key, i) => {
        html += `${pad}  <span class="key">"${key}"</span>: ${renderTree(obj[key], indent + 1)}`;
        if (i < keys.length - 1) html += ',';
        html += '\n';
      });
      html += `${pad}}`;
      return html;
    }
    if (typeof obj === 'string') return `${pad}<span class="val">"${obj}"</span>`;
    if (typeof obj === 'boolean') return `${pad}<span class="val">${obj}</span>`;
    if (typeof obj === 'number') return `${pad}<span class="val">${obj}</span>`;
    return `${pad}${String(obj)}`;
  }

  validateBtn.addEventListener('click', () => {
    const jsonText = jsonInput.value.trim();
    const schemaText = schemaInput.value.trim();

    if (!jsonText || !schemaText) {
      alert('Please provide both JSON and JSON Schema.');
      return;
    }

    let instance, schema;
    try {
      instance = JSON.parse(jsonText);
    } catch (e) {
      alert('Invalid JSON: ' + e.message);
      return;
    }
    try {
      schema = JSON.parse(schemaText);
    } catch (e) {
      alert('Invalid JSON Schema: ' + e.message);
      return;
    }

    const errors = validate(instance, schema);
    const isValid = errors.length === 0;

    validBadge.textContent = isValid ? 'Valid' : 'Invalid';
    validBadge.className = 'badge ' + (isValid ? 'ok' : 'bad');

    errorsEl.innerHTML = errors.map(e => `
      <div class="error-item">
        <span class="path">${e.path}</span>: ${e.message}
      </div>
    `).join('');

    treeEl.innerHTML = '<pre>' + renderTree(instance) + '</pre>';
    output.classList.remove('hidden');
    output.scrollIntoView({ behavior: 'smooth' });
  });
})();