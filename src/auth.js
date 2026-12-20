import { timingSafeEqual } from 'node:crypto';

export function isValidMcpAccessToken(candidate, expected = process.env.MCP_ACCESS_TOKEN) {
  if (typeof candidate !== 'string' || typeof expected !== 'string' || !candidate || !expected) return false;
  const supplied = Buffer.from(candidate, 'utf8');
  const configured = Buffer.from(expected, 'utf8');
  return supplied.length === configured.length && timingSafeEqual(supplied, configured);
}
