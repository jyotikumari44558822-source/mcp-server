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
      localUrlResolvers: true,
      graphVersion: process.env.META_GRAPH_VERSION || 'v27.0',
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
  assert.equal(isMetaGraphAction('facebook_get_album_items'), true);
  assert.equal(isMetaGraphAction('facebook_get_post_id'), true);
  assert.equal(isMetaGraphAction('facebook_ads_search'), true);
  assert.equal(isMetaGraphAction('facebook_ads_keywords'), true);
  assert.equal(isMetaGraphAction('facebook_ads_page_details'), true);
  assert.equal(isMetaGraphAction('facebook_ads_archive_details'), true);
  assert.equal(isMetaGraphAction('facebook_ads_countries'), true);
  assert.equal(isMetaGraphAction('facebook_download_media'), true);
  assert.equal(isMetaGraphAction('facebook_marketplace_city_coordinates'), true);
  assert.equal(isMetaGraphAction('instagram_get_user_id'), true);
  assert.equal(isMetaGraphAction('facebook_search_people'), false);
  await assert.rejects(
    callMetaGraph('facebook_search_people', { query: 'someone' }),
    /not supported by the official Meta Graph adapter/,
  );
});

test('local URL resolvers parse Facebook post IDs and Instagram shortcodes without credentials', async () => {
  assert.deepEqual(await callMetaGraph('facebook_get_post_id', { link: 'https://www.facebook.com/example/posts/123456789' }), { id: '123456789', source: 'url_parser' });
  assert.deepEqual(await callMetaGraph('instagram_get_post_id', { link: 'https://www.instagram.com/p/AbC123_xY/' }), { shortcode: 'AbC123_xY', note: 'Instagram shortcode is not the numeric media ID required by the Graph API.', source: 'url_parser' });
  assert.equal((await callMetaGraph('instagram_get_user_id', { link: 'https://www.instagram.com/example_user/' })).username, 'example_user');
  assert.equal((await callMetaGraph('instagram_get_user_id', { username: '@example_user' })).username, 'example_user');
  assert.equal(isMetaGraphAction('facebook_get_post_details_extended'), false);
});

test('Ad Library adapter requires its own token and validates query inputs', async () => {
  const before = process.env.META_AD_LIBRARY_ACCESS_TOKEN;
  delete process.env.META_AD_LIBRARY_ACCESS_TOKEN;
  try {
    await assert.rejects(callMetaGraph('facebook_ads_search', { query: 'shoes', country: 'IN' }), /missing META_AD_LIBRARY_ACCESS_TOKEN/);
    process.env.META_AD_LIBRARY_ACCESS_TOKEN = 'test-token';
    await assert.rejects(callMetaGraph('facebook_ads_search', { query: 'x'.repeat(101), country: 'IN' }), /100 characters or fewer/);
    await assert.rejects(callMetaGraph('facebook_ads_search', { query: 'shoes', country: 'India' }), /ISO country code or ALL/);
  } finally {
    if (before === undefined) delete process.env.META_AD_LIBRARY_ACCESS_TOKEN;
    else process.env.META_AD_LIBRARY_ACCESS_TOKEN = before;
  }
});

test('configured Facebook Page ID lookup does not require a Page access token', async () => {
  const beforeId = process.env.META_PAGE_ID;
  const beforeToken = process.env.META_PAGE_ACCESS_TOKEN;
  process.env.META_PAGE_ID = 'page-123';
  delete process.env.META_PAGE_ACCESS_TOKEN;
  try {
    assert.deepEqual(
      await callMetaGraph('facebook_get_page_id', { link: 'https://www.facebook.com/example' }),
      { id: 'page-123', source: 'configured_meta_page' },
    );
  } finally {
    if (beforeId === undefined) delete process.env.META_PAGE_ID;
    else process.env.META_PAGE_ID = beforeId;
    if (beforeToken === undefined) delete process.env.META_PAGE_ACCESS_TOKEN;
    else process.env.META_PAGE_ACCESS_TOKEN = beforeToken;
  }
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


test('Ads Library country metadata is available without credentials', async () => {
  const result = await callMetaGraph('facebook_ads_countries');
  const codes = result.data.map((item) => item.code);
  assert.ok(codes.includes('ALL'));
  assert.ok(codes.includes('IN'));
  assert.ok(codes.includes('US'));
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(result.source, 'meta_ads_archive_documentation');
});

test('Ads Library archive detail validates numeric archive IDs before network access', async () => {
  await assert.rejects(
    callMetaGraph('facebook_ads_archive_details', { ad_archive_id: 'not-an-id' }),
    /numeric Meta Ad Library archive ID/,
  );
});


test('Facebook media resolver rejects non-Facebook URLs before invoking yt-dlp', async () => {
  await assert.rejects(
    callMetaGraph('facebook_download_media', { url: 'https://example.com/video.mp4' }),
    /Only facebook.com and fb.watch URLs are accepted/,
  );
  await assert.rejects(
    callMetaGraph('facebook_download_media', { url: 'file:///etc/passwd' }),
    /Only HTTP\(S\) Facebook media URLs are accepted/,
  );
});
