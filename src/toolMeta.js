// Shared MCP metadata for the repository-owned Facebook and Instagram tools.
// The 12 grouped tools and 50 actions are defined in groups.js and tools.js.

export const SERVER_IDENTITY = {
  name: 'independent-social-data-mcp',
  title: 'Social Data',
  description: 'Facebook and Instagram data tools with a provider-independent backend.',
};

const ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: true,
};

export const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    result: {
      description: 'JSON response from the configured data provider. Object or array depending on the action.',
    },
    creditsCharged: {
      type: ['integer', 'null'],
      description: 'Credits charged for this call, or null when the provider does not report credits.',
    },
    creditsRemaining: {
      type: ['integer', 'null'],
      description: 'Credits remaining, or null when the provider does not report credits.',
    },
  },
  required: ['result'],
};

const WORD_OVERRIDES = { id: 'ID', ids: 'IDs', url: 'URL', api: 'API', by: 'by' };

export function toolTitle(name) {
  const [platform, ...rest] = name.split('_');
  const word = (w) => WORD_OVERRIDES[w] || w.charAt(0).toUpperCase() + w.slice(1);
  return `${word(platform)}: ${rest.map(word).join(' ')}`;
}

export function enrichTool(tool) {
  const title = toolTitle(tool.name);
  return {
    name: tool.name,
    title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    outputSchema: OUTPUT_SCHEMA,
    annotations: { title, ...ANNOTATIONS },
  };
}

const intOrNull = (v) => (Number.isInteger(v) ? v : null);

export function buildStructuredResult(data) {
  const meta = data && !Array.isArray(data) && typeof data === 'object' ? data.meta : undefined;
  return {
    result: data ?? null,
    creditsCharged: intOrNull(meta?.creditsCharged),
    creditsRemaining: intOrNull(meta?.creditsRemaining),
  };
}
