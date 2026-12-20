import test from 'node:test';
import assert from 'node:assert/strict';
import { callMetaGraph, isMetaGraphAction, metaGraphCapabilities } from '../src/providers/metaGraph.js';

test('official adapter advertises only configured assets', () => {
  const names = ['META_PAGE_ID','META_PAGE_ACCESS_TOKEN','META_IG_USER_ID','META_IG_ACCESS_TOKEN'];
  const before = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  for (const name of names) delete process.env[name];
  try {
    assert.deepEqual(metaGraphCapabilities(), {
      facebookPages: false,
      instagramProfessional: false,
      graphVersion: process.env.META_GRAPH_VERSION || 'v26.0',
    });
    process.env.META_PAGE_ID = 'page-123';
    process.env.META_PAGE_ACCESS_TOKEN = 'page-token';
    assert.equal(metaGraphCapabilities().facebookPages, true);
    process.env.META_IG_USER_ID = 'ig-123';
    assert.equal(metaGraphCapabilities().instagramProfessional, true);
  } finally {
    for (const name of names) {
      if (before[name] === undefined) delete process.env[name];
      else process.env[name] = before[name];
    }
  }
});

test('adapter allowlist is narrow and rejects unsupported actions without network access', async () => {
  assert.equal(isMetaGraphAction('facebook_get_page_posts'), true);
  assert.equal(isMetaGraphAction('facebook_search_people'), false);
  await assert.rejects(
    callMetaGraph('facebook_search_people', { query: 'someone' }),
    /not supported by the official Meta Graph adapter/,
  );
});

test('Facebook page ID action requires an explicitly configured page', async () => {
  const before = process.env.META_PAGE_ID;
  delete process.env.META_PAGE_ID;
  try {
    await assert.rejects(
      callMetaGraph('facebook_get_page_id', { link: 'https://facebook.com/example' }),
      /missing META_PAGE_ID/,
    );
  } finally {
    if (before !== undefined) process.env.META_PAGE_ID = before;
  }
});
