'use strict';

const crypto = require('crypto');

const tools = [
  { type: 'function', name: 'json_format', description: 'Validate and pretty-print JSON, or minify it. Use when inspecting or preparing JSON.', strict: true, parameters: { type: 'object', properties: { json: { type: 'string' }, mode: { type: 'string', enum: ['format', 'minify'] } }, required: ['json', 'mode'], additionalProperties: false } },
  { type: 'function', name: 'jwt_decode', description: 'Decode a JWT header and payload for inspection. This does NOT verify the signature or establish authenticity. Never describe it as verified.', strict: true, parameters: { type: 'object', properties: { token: { type: 'string' } }, required: ['token'], additionalProperties: false } },
  { type: 'function', name: 'url_encode_decode', description: 'Encode or decode a URL component, such as a query parameter value.', strict: true, parameters: { type: 'object', properties: { value: { type: 'string' }, mode: { type: 'string', enum: ['encode', 'decode'] } }, required: ['value', 'mode'], additionalProperties: false } },
  { type: 'function', name: 'timestamp_convert', description: 'Convert Unix seconds or milliseconds to ISO/local date information, or convert an ISO date string to Unix timestamps.', strict: true, parameters: { type: 'object', properties: { mode: { type: 'string', enum: ['to_date', 'from_date'] }, value: { type: 'string' }, unit: { type: 'string', enum: ['seconds', 'milliseconds'] } }, required: ['mode', 'value', 'unit'], additionalProperties: false } },
  { type: 'function', name: 'hash_generate', description: 'Generate a SHA-1, SHA-256, SHA-384, or SHA-512 digest of supplied text. Hashes are not encryption.', strict: true, parameters: { type: 'object', properties: { value: { type: 'string' }, algorithm: { type: 'string', enum: ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] } }, required: ['value', 'algorithm'], additionalProperties: false } },
  { type: 'function', name: 'json_yaml_convert', description: 'Convert JSON to YAML or common YAML configuration syntax to JSON. Supports basic maps, lists, strings, numbers, booleans and null; not advanced YAML features such as anchors or tags.', strict: true, parameters: { type: 'object', properties: { value: { type: 'string' }, mode: { type: 'string', enum: ['json_to_yaml', 'yaml_to_json'] } }, required: ['value', 'mode'], additionalProperties: false } }
];

function decodeJwt(token) {
  const parts = String(token).trim().split('.');
  if (parts.length !== 3 || parts.some(p => !p)) throw new Error('A JWT must contain three non-empty dot-separated parts.');
  const decode = part => {
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
    return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
  };
  return { header: decode(parts[0]), payload: decode(parts[1]), signature: 'present, NOT verified' };
}

function yamlScalar(value) {
  if (value === null) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  const s = String(value);
  if (s === '' || /^(true|false|null|~|[-+]?\d+(\.\d+)?([eE][-+]?\d+)?)$/i.test(s) || /^(yes|no|on|off)$/i.test(s) || /^\s|\s$/.test(s) || /[:#\[\]{},&*!|>'"%@\x60]/.test(s) || s.includes('\n')) return JSON.stringify(s);
  return s;
}
function toYaml(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return pad + '[]';
    return value.map(item => {
      if (item !== null && typeof item === 'object') return pad + '-\n' + toYaml(item, indent + 2);
      return pad + '- ' + yamlScalar(item);
    }).join('\n');
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (!entries.length) return pad + '{}';
    return entries.map(([key, val]) => {
      const k = /^[A-Za-z0-9_-]+$/.test(key) ? key : JSON.stringify(key);
      if (val !== null && typeof val === 'object' && Object.keys(val).length) return pad + k + ':\n' + toYaml(val, indent + 2);
      if (val && typeof val === 'object') return pad + k + ': ' + (Array.isArray(val) ? '[]' : '{}');
      return pad + k + ': ' + yamlScalar(val);
    }).join('\n');
  }
  return pad + yamlScalar(value);
}
function parseYaml(source) {
  const lines = String(source).replace(/\r/g, '').split('\n').map((raw, index) => {
    if (/\t/.test((raw.match(/^\s*/) || [''])[0])) throw new Error('Tabs are not allowed for indentation (line ' + (index + 1) + ').');
    return { raw, indent: (raw.match(/^ */) || [''])[0].length, text: raw.trim(), line: index + 1 };
  }).filter(x => x.text && !x.text.startsWith('#') && x.text !== '---' && x.text !== '...');
  if (!lines.length) return null;
  function scalar(s) {
    const v = s.trim();
    if (v === '') return '';
    if (v === 'null' || v === '~') return null;
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(v)) return Number(v);
    if (v.startsWith('"')) return JSON.parse(v);
    if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
    if (v.startsWith('[') || v.startsWith('{')) { try { return JSON.parse(v); } catch (_) {} }
    return v.replace(/\s+#.*$/, '');
  }
  function splitPair(s) {
    let quote = '', depth = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quote) { if (c === quote && s[i - 1] !== '\\') quote = ''; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '[' || c === '{') depth++;
      else if (c === ']' || c === '}') depth--;
      else if (c === ':' && depth === 0 && (i === s.length - 1 || /\s/.test(s[i + 1]))) return [s.slice(0, i).trim(), s.slice(i + 1).trim()];
    }
    return null;
  }
  function parseBlock(pos, indent) {
    if (pos >= lines.length || lines[pos].indent < indent) return [null, pos];
    const isArray = lines[pos].text === '-' || lines[pos].text.startsWith('- ');
    const container = isArray ? [] : {};
    while (pos < lines.length && lines[pos].indent === indent) {
      const line = lines[pos];
      if (isArray) {
        if (!(line.text === '-' || line.text.startsWith('- '))) throw new Error('Mixed list and map entries on line ' + line.line + '.');
        const rest = line.text.slice(1).trim(); pos++;
        if (!rest) {
          if (pos < lines.length && lines[pos].indent > indent) { const child = parseBlock(pos, lines[pos].indent); container.push(child[0]); pos = child[1]; }
          else container.push(null);
        } else if (splitPair(rest)) {
          const pair = splitPair(rest), key = scalar(pair[0]), val = pair[1], obj = {};
          if (!pair[0]) throw new Error('Missing key on line ' + line.line + '.');
          if (val) obj[key] = scalar(val);
          else if (pos < lines.length && lines[pos].indent > indent) { const child = parseBlock(pos, lines[pos].indent); obj[key] = child[0]; pos = child[1]; }
          else obj[key] = null;
          if (pos < lines.length && lines[pos].indent > indent) {
            const extra = parseBlock(pos, lines[pos].indent);
            if (!Array.isArray(extra[0]) && extra[0] && typeof extra[0] === 'object') Object.assign(obj, extra[0]);
            else throw new Error('Expected map fields after list item on line ' + line.line + '.');
            pos = extra[1];
          }
          container.push(obj);
        } else container.push(scalar(rest));
      } else {
        const pair = splitPair(line.text);
        if (!pair) throw new Error('Expected key: value on line ' + line.line + '.');
        const key = scalar(pair[0]), val = pair[1];
        if (typeof key !== 'string' && typeof key !== 'number') throw new Error('Invalid map key on line ' + line.line + '.');
        if (Object.prototype.hasOwnProperty.call(container, key)) throw new Error('Duplicate key "' + key + '" on line ' + line.line + '.');
        pos++;
        if (val) container[key] = scalar(val);
        else if (pos < lines.length && lines[pos].indent > indent) { const child = parseBlock(pos, lines[pos].indent); container[key] = child[0]; pos = child[1]; }
        else container[key] = null;
      }
    }
    if (pos < lines.length && lines[pos].indent > indent) throw new Error('Unexpected indentation on line ' + lines[pos].line + '.');
    return [container, pos];
  }
  const parsed = parseBlock(0, lines[0].indent);
  if (parsed[1] !== lines.length) throw new Error('Could not parse line ' + lines[parsed[1]].line + '.');
  return parsed[0];
}

function runDeveloperTool(name, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Tool arguments must be an object.');
  switch (name) {
    case 'json_format': {
      const parsed = JSON.parse(String(args.json));
      return JSON.stringify(parsed, null, args.mode === 'minify' ? 0 : 2);
    }
    case 'jwt_decode':
      return JSON.stringify(decodeJwt(args.token), null, 2);
    case 'url_encode_decode':
      return args.mode === 'encode' ? encodeURIComponent(String(args.value)) : decodeURIComponent(String(args.value).replace(/\+/g, ' '));
    case 'timestamp_convert': {
      if (args.mode === 'from_date') {
        const ms = new Date(String(args.value)).getTime();
        if (!Number.isFinite(ms)) throw new Error('Date value is invalid.');
        return JSON.stringify({ unix_seconds: Math.floor(ms / 1000), unix_milliseconds: ms, iso_utc: new Date(ms).toISOString() }, null, 2);
      }
      const raw = Number(args.value);
      if (!String(args.value).trim() || !Number.isFinite(raw)) throw new Error('Enter a valid numeric timestamp.');
      const ms = args.unit === 'seconds' ? raw * 1000 : raw;
      const date = new Date(ms);
      if (!Number.isFinite(date.getTime())) throw new Error('Timestamp is outside the supported date range.');
      return JSON.stringify({ local: date.toLocaleString(), iso_utc: date.toISOString(), unix_seconds: Math.floor(ms / 1000), unix_milliseconds: ms }, null, 2);
    }
    case 'hash_generate': {
      const algorithm = String(args.algorithm).toLowerCase().replace('-', '');
      if (!['sha1', 'sha256', 'sha384', 'sha512'].includes(algorithm)) throw new Error('Unsupported hash algorithm.');
      return crypto.createHash(algorithm).update(String(args.value), 'utf8').digest('hex');
    }
    case 'json_yaml_convert':
      return args.mode === 'json_to_yaml' ? toYaml(JSON.parse(String(args.value))) : JSON.stringify(parseYaml(args.value), null, 2);
    default:
      throw new Error('Unknown SEN AI developer utility: ' + name);
  }
}

module.exports = { tools, runDeveloperTool };
