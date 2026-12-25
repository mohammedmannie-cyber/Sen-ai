const test = require('node:test');
const assert = require('node:assert/strict');
const { tools, runDeveloperTool } = require('../lib/developer-tools');

test('registers exactly the six documented developer utilities', () => {
  assert.deepEqual(
    tools.map(tool => tool.name).sort(),
    ['hash_generate', 'json_format', 'json_yaml_convert', 'jwt_decode', 'timestamp_convert', 'url_encode_decode'].sort()
  );
});

test('formats and minifies JSON', () => {
  assert.equal(runDeveloperTool('json_format', { json: '{"a":1}', mode: 'format' }), '{\n  "a": 1\n}');
  assert.equal(runDeveloperTool('json_format', { json: '{"a":1}', mode: 'minify' }), '{"a":1}');
  assert.throws(() => runDeveloperTool('json_format', { json: '{bad}', mode: 'format' }));
});

test('decodes JWT header and payload without claiming signature verification', () => {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: 'user-1' }), 'signature'].join('.');
  const result = JSON.parse(runDeveloperTool('jwt_decode', { token }));
  assert.deepEqual(result.header, { alg: 'HS256', typ: 'JWT' });
  assert.deepEqual(result.payload, { sub: 'user-1' });
  assert.equal(result.signature, 'present, NOT verified');
});

test('encodes and decodes URL components', () => {
  assert.equal(runDeveloperTool('url_encode_decode', { value: 'hello world&x=1', mode: 'encode' }), 'hello%20world%26x%3D1');
  assert.equal(runDeveloperTool('url_encode_decode', { value: 'hello+world%26x%3D1', mode: 'decode' }), 'hello world&x=1');
});

test('converts Unix timestamps and ISO dates deterministically', () => {
  const fromUnix = JSON.parse(runDeveloperTool('timestamp_convert', { mode: 'to_date', value: '1700000000', unit: 'seconds' }));
  assert.equal(fromUnix.iso_utc, '2023-11-14T22:13:20.000Z');
  const fromDate = JSON.parse(runDeveloperTool('timestamp_convert', { mode: 'from_date', value: '2023-11-14T22:13:20.000Z', unit: 'seconds' }));
  assert.equal(fromDate.unix_seconds, 1700000000);
  assert.equal(fromDate.unix_milliseconds, 1700000000000);
  assert.throws(() => runDeveloperTool('timestamp_convert', { mode: 'to_date', value: 'not-a-time', unit: 'seconds' }));
});

test('generates a real SHA-256 digest', () => {
  assert.equal(
    runDeveloperTool('hash_generate', { value: 'abc', algorithm: 'SHA-256' }),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('converts basic JSON and YAML in both directions', () => {
  const yaml = runDeveloperTool('json_yaml_convert', {
    value: '{"hello":"world","enabled":true,"items":[1,2]}',
    mode: 'json_to_yaml'
  });
  assert.equal(yaml, 'hello: world\nenabled: true\nitems:\n  - 1\n  - 2');
  const json = runDeveloperTool('json_yaml_convert', {
    value: 'hello: world\ncount: 2\nitems:\n  - alpha\n  - beta',
    mode: 'yaml_to_json'
  });
  assert.deepEqual(JSON.parse(json), { hello: 'world', count: 2, items: ['alpha', 'beta'] });
});

test('rejects unknown utilities and malformed arguments', () => {
  assert.throws(() => runDeveloperTool('unknown_tool', {}), /Unknown SEN AI developer utility/);
  assert.throws(() => runDeveloperTool('json_format', null), /Tool arguments must be an object/);
});
