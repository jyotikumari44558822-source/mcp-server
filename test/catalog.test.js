import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tools } from '../src/tools.js';
import { GROUPS, groupedTools } from '../src/groups.js';
import { currentTools, currentGroupedTools, catalogStatus, startLiveCatalog } from '../src/liveCatalog.js';

test('the local contract retains all 50 actions and 12 grouped tools', () => {
  assert.equal(tools.length, 50);
  assert.equal(GROUPS.length, 12);
  assert.equal(groupedTools.length, 12);
  assert.deepEqual(currentTools(), tools);
  assert.deepEqual(currentGroupedTools(), groupedTools);
  assert.equal(new Set(tools.map((tool) => tool.name)).size, 50);
});

test('every action remains assigned to a grouped tool', () => {
  const groupedActionNames = new Set(
    GROUPS.flatMap((group) => Object.values(group.actions)),
  );
  assert.equal(groupedActionNames.size, 50);
  for (const tool of tools) assert.ok(groupedActionNames.has(tool.name), tool.name);
});

test('catalog startup is local and performs no remote refresh', async () => {
  assert.deepEqual(await startLiveCatalog(), {
    source: 'local',
    version: null,
    fetchedAt: null,
    routes: 50,
  });
  assert.deepEqual(catalogStatus(), {
    source: 'local',
    version: null,
    fetchedAt: null,
    routes: 50,
  });
});
