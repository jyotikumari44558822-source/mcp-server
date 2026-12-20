#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { SERVER_IDENTITY, buildStructuredResult } from './src/toolMeta.js';

const API_KEY = process.env.MCP_ACCESS_TOKEN || process.argv[2];
const MCP_PROXY_URL = process.env.MCP_PROXY_URL || 'http://127.0.0.1:3001';

if (!API_KEY) {
  console.error('Error: MCP_ACCESS_TOKEN environment variable or access token argument required');
  console.error('Usage: independent-social-mcp <access-token>');
  process.exit(1);
}

const server = new Server(
  {
    ...SERVER_IDENTITY,
    version: '2.2.0',
  },
  {
    capabilities: {
      // The tool list follows the configured MCP server's local catalog (
      // descriptions, parameters): re-fetched periodically, and clients
      // are told when it changes. Tool and action names never change.
      tools: { listChanged: true },
    },
  }
);

const TOOLS_REFRESH_MS = Number(process.env.MCP_TOOLS_REFRESH_MS) || 600_000;

// Fetch tools from server. null on failure (the caller keeps what it has).
async function getTools() {
  try {
    // format=full adds titles, annotations and outputSchema. This client
    // returns structuredContent on success, which outputSchema requires.
    const response = await fetch(`${MCP_PROXY_URL}/tools?format=full`, { signal: AbortSignal.timeout(10_000) });
    const data = await response.json();
    return Array.isArray(data?.tools) && data.tools.length ? data.tools : null;
  } catch (error) {
    console.error('Failed to fetch tools:', error);
    return null;
  }
}

let cachedTools = null;
let cachedAt = 0;

/** Re-fetch the list; true if it changed. Keeps the last good list on failure. */
async function refreshTools() {
  const fresh = await getTools();
  if (!fresh) return false;
  const changed = cachedTools !== null && JSON.stringify(fresh) !== JSON.stringify(cachedTools);
  cachedTools = fresh;
  cachedAt = Date.now();
  return changed;
}

function clientLabel() {
  const info = server.getClientVersion();
  return info?.name ? `${info.name}/${info.version || '?'} (npm 2.2.0)` : 'unknown (npm 2.2.0)';
}

server.setRequestHandler(ListToolsRequestSchema, async () => {
  if (!cachedTools || Date.now() - cachedAt > TOOLS_REFRESH_MS) {
    await refreshTools();
  }
  return { tools: cachedTools || [] };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    const response = await fetch(`${MCP_PROXY_URL}/proxy`, {
      method: 'POST',
      headers: {
        'x-api-key': API_KEY,
        'Content-Type': 'application/json',
        // Lets the server's call log say which MCP client is in use.
        'x-mcp-client': clientLabel(),
      },
      body: JSON.stringify({
        tool: name,
        arguments: args,
      }),
    });

    const result = await response.json();

    if (result.success) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result.data, null, 2),
          },
        ],
        structuredContent: buildStructuredResult(result.data),
      };
    } else {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result.data || result, null, 2),
          },
        ],
        isError: true,
      };
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            error: error.message,
            tool: name,
          }),
        },
      ],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('✅ Independent Social Data MCP client running');
  console.error(`🔑 Using MCP access token: ${API_KEY.substring(0, 8)}...`);
  console.error(`🌐 Proxy URL: ${MCP_PROXY_URL}`);

  // Tell the client when tool definitions change.
  const timer = setInterval(async () => {
    if (cachedTools && (await refreshTools())) {
      server.sendToolListChanged().catch(() => {});
    }
  }, TOOLS_REFRESH_MS);
  timer.unref();
}

main().catch((error) => {
  console.error('❌ Server error:', error);
  process.exit(1);
});