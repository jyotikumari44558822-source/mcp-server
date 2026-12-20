import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidMcpAccessToken } from '../src/auth.js';

test('MCP access token requires a configured secret and exact match', () => {
  assert.equal(isValidMcpAccessToken('secret', 'secret'), true);
  assert.equal(isValidMcpAccessToken('wrong', 'secret'), false);
  assert.equal(isValidMcpAccessToken('secret', ''), false);
  assert.equal(isValidMcpAccessToken('', 'secret'), false);
  assert.equal(isValidMcpAccessToken(null, 'secret'), false);
  assert.equal(isValidMcpAccessToken('secret', undefined), false);
});
