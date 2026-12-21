// Local, immutable tool catalog.
// The MCP contract is owned by this repository: no runtime request is made
// to SocialAPIs (or any third-party catalog service) to discover or mutate it.
// Keep src/tools.js and src/groups.js as the single sources of truth.

import { tools as bundledTools } from './tools.js';
import { groupedTools as bundledGrouped } from './groups.js';

export const currentTools = () => bundledTools;
export const currentGroupedTools = () => bundledGrouped;

export const catalogStatus = () => ({
  source: 'local',
  version: null,
  fetchedAt: null,
  routes: bundledTools.length,
});

export const catalogChanges = () => [];

export function onToolsChanged() {
  // The local catalog is immutable at runtime; no refresh notifications.
  return () => {};
}

// Kept as a compatibility export for server.js and existing consumers.
// It intentionally performs no network request.
export async function startLiveCatalog() {
  return catalogStatus();
}

// Compatibility test helper.
export function _resetForTest() {}
