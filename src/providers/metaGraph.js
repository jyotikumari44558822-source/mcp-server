import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);

const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v27.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const IG_GRAPH_BASE = `https://graph.instagram.com/${GRAPH_VERSION}`;

const PAGE_ACTIONS = new Set([
  'facebook_get_page_id', 'facebook_get_page_details', 'facebook_get_page_posts',
  'facebook_get_page_videos', 'facebook_get_page_reels', 'facebook_get_page_albums',
]);
const POST_ACTIONS = new Set([
  'facebook_get_album_items',
  'facebook_get_post_details',
  'facebook_get_post_attachments', 'facebook_get_video_details',
  'facebook_get_post_comments',
]);
const AD_LIBRARY_ACTIONS = new Set(['facebook_ads_search', 'facebook_ads_keywords', 'facebook_ads_page_details', 'facebook_ads_archive_details', 'facebook_ads_countries']);
const AD_LIBRARY_COUNTRIES = 'ALL BR IN GB US CA AR AU AT BE CL CN CO HR DK DO EG FI FR DE GR HK ID IE IL IT JP JO KW LB MY MX NL NZ NG NO PK PA PE PH PL RU SA RS SG ZA KR ES SE CH TW TH TR AE VE PT LU BG CZ SI IS SK LT TT BD LK KE HU MA CY JM EC RO BO GT CR QA SV HN NI PY UY PR BA PS TN BH VN GH MU UA MT BS MV OM MK LV EE IQ DZ AL NP MO ME SN GE BN UG GP BB AZ TZ LY MQ CM BW ET KZ NA MG NC MD FJ BY JE GU YE ZM IM HT KH AW PF AF BM GY AM MW AG RW GG GM FO LC KY BJ AD GD VI BZ VC MN MZ ML AO GF UZ DJ BF MC TG GL GA GI CD KG PG BT KN SZ LS LA LI MP SR SC VG TC DM MR AX SM SL NE CG AI YT CV GN TM BI TJ VU SB ER WS AS FK GQ TO KM PW FM CF SO MH VA TD KI ST TV NR RE LR ZW CI MM AN AQ BQ BV IO CX CC CK CW TF GW HM XK MS NU NF PN BL SH MF PM SX GS SS SJ TL TK UM WF EH SY'.split(' ');
const GEOCODING_ACTIONS = new Set(['facebook_marketplace_city_coordinates']);
let lastGeocodingRequestAt = 0;
const MEDIA_ACTIONS = new Set(['facebook_download_media']);
const LOCAL_ACTIONS = new Set([
  'facebook_get_post_id', 'instagram_get_user_id', 'instagram_get_post_id',
]);
const IG_ACTIONS = new Set([
  'instagram_get_profile_details', 'instagram_get_profile_posts',
  'instagram_get_profile_reels',
]);

export function metaGraphCapabilities() {
  return {
    facebookPages: Boolean(process.env.META_PAGE_ID && process.env.META_PAGE_ACCESS_TOKEN),
    instagramProfessional: Boolean(process.env.META_IG_USER_ID && (process.env.META_IG_ACCESS_TOKEN || process.env.META_PAGE_ACCESS_TOKEN)),
    localUrlResolvers: true,
    graphVersion: GRAPH_VERSION,
  };
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Meta Graph adapter is missing ${name}.`);
  return value;
}

function pageIdFromArgs(args = {}) {
  const configured = process.env.META_PAGE_ID;
  const supplied = args.profile_id || args.page_id;
  if (supplied && configured && supplied !== configured) {
    throw new Error('This Meta Graph connection is configured for a different Page ID.');
  }
  if (supplied && !configured) return supplied;
  return requiredEnv('META_PAGE_ID');
}

function facebookObjectId(args = {}, field = 'link') {
  const direct = args.post_id || args.video_id;
  if (direct && /^\d+(?:_\d+)?$/.test(String(direct))) return String(direct);
  const raw = args[field];
  if (!raw) throw new Error(`Provide ${field} or a numeric object ID.`);
  let url;
  try { url = new URL(raw); } catch { throw new Error('The supplied Facebook link is not a valid URL.'); }
  if (!/(^|\.)facebook\.com$/i.test(url.hostname)) throw new Error('Only facebook.com URLs are accepted.');
  const queryId = url.searchParams.get('story_fbid');
  const owner = url.searchParams.get('id');
  if (queryId && owner) return `${owner}_${queryId}`;
  const patterns = [
    /\/(?:posts|videos|reel|reels)\/(\d+)/i,
    /\/(?:photo|permalink)\/(?:\?fbid=)?(\d+)/i,
  ];
  for (const pattern of patterns) {
    const match = url.pathname.match(pattern);
    if (match) return match[1];
  }
  const fbid = url.searchParams.get('fbid');
  if (fbid && /^\d+$/.test(fbid)) return fbid;
  throw new Error('Could not reliably extract a numeric Facebook object ID from this URL.');
}

function instagramShortcode(args = {}, field = 'link') {
  const raw = args[field];
  if (!raw) throw new Error(`Provide ${field}.`);
  let url;
  try { url = new URL(raw); } catch { throw new Error('The supplied Instagram link is not a valid URL.'); }
  if (!/(^|\.)instagram\.com$/i.test(url.hostname)) throw new Error('Only instagram.com URLs are accepted.');
  const match = url.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match) throw new Error('Could not extract an Instagram shortcode from this URL.');
  return match[1];
}

async function graphRequest(base, path, token, params = {}) {
  const url = new URL(`${base}/${path.replace(/^\/+/, '')}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(30000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) {
    const error = payload.error || {};
    const message = error.message || `Meta Graph API returned HTTP ${response.status}`;
    const code = error.code ? ` (Meta error ${error.code})` : '';
    throw new Error(`${message}${code}`);
  }
  return payload;
}

function pageArgs(args = {}) {
  return { limit: Math.min(100, Math.max(1, Number(args.limit) || 25)), after: args.end_cursor || undefined };
}

function pageToken() { return requiredEnv('META_PAGE_ACCESS_TOKEN'); }
function adLibraryToken() { return requiredEnv('META_AD_LIBRARY_ACCESS_TOKEN'); }

async function adLibraryRequest(args = {}) {
  const country = String(args.country || 'ALL').toUpperCase();
  if (!/^[A-Z]{2,3}$/.test(country)) throw new Error('country must be an ISO country code or ALL.');
  const query = String(args.query || '').trim();
  const pageId = String(args.ad_page_id || args.page_id || '').trim();
  if (!query && !pageId) throw new Error('Provide query or ad_page_id.');
  if (query.length > 100) throw new Error('Ad Library search query must be 100 characters or fewer.');
  const url = new URL(`${GRAPH_BASE}/ads_archive`);
  url.searchParams.set('ad_reached_countries', JSON.stringify([country]));
  url.searchParams.set('ad_type', 'ALL');
  url.searchParams.set('ad_active_status', String(args.activeStatus || 'ACTIVE').toUpperCase());
  url.searchParams.set('fields', 'id,page_id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_delivery_start_time,ad_delivery_stop_time,ad_snapshot_url,publisher_platforms');
  url.searchParams.set('limit', String(Math.min(100, Math.max(1, Number(args.limit) || 25))));
  if (query) url.searchParams.set('search_terms', query);
  if (pageId) url.searchParams.set('search_page_ids', pageId);
  if (args.after_time) url.searchParams.set('ad_delivery_date_min', args.after_time);
  if (args.before_time) url.searchParams.set('ad_delivery_date_max', args.before_time);
  if (args.end_cursor) url.searchParams.set('after', args.end_cursor);
  const response = await fetch(url, { headers: { Authorization: `Bearer ${adLibraryToken()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) {
    const error = payload.error || {};
    throw new Error(`${error.message || `Meta Ad Library API returned HTTP ${response.status}`}${error.code ? ` (Meta error ${error.code})` : ''}`);
  }
  return payload;
}
function igToken() { return process.env.META_IG_ACCESS_TOKEN || pageToken(); }

function validateFacebookMediaUrl(raw) {
  let url;
  try { url = new URL(String(raw || '')); } catch { throw new Error('url must be a valid Facebook media URL.'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only HTTP(S) Facebook media URLs are accepted.');
  if (url.username || url.password || url.port) throw new Error('Facebook media URL must not contain credentials or a custom port.');
  const host = url.hostname.toLowerCase();
  if (!(host === 'facebook.com' || host.endsWith('.facebook.com') || host === 'fb.watch')) {
    throw new Error('Only facebook.com and fb.watch URLs are accepted.');
  }
  return url.toString();
}

async function resolveFacebookMedia(raw) {
  const url = validateFacebookMediaUrl(raw);
  const executable = process.env.YT_DLP_PATH || 'yt-dlp';
  let stdout;
  try {
    ({ stdout } = await execFileAsync(executable, [
      '--ignore-config', '--no-warnings', '--no-playlist', '--skip-download',
      '--dump-single-json', '--no-simulate', '--socket-timeout', '15', '--',
      url,
    ], { timeout: 45000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }));
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('yt-dlp executable not found. Install yt-dlp and ensure it is on PATH, or set YT_DLP_PATH.');
    if (error.killed) throw new Error('yt-dlp media metadata lookup timed out after 45 seconds.');
    const detail = String(error.stderr || error.message || 'unknown yt-dlp error').trim().slice(0, 500);
    throw new Error(`yt-dlp could not resolve this public media URL: ${detail}`);
  }
  let info;
  try { info = JSON.parse(stdout); } catch { throw new Error('yt-dlp returned invalid JSON metadata.'); }
  const formats = (Array.isArray(info.formats) ? info.formats : [])
    .filter((item) => typeof item.url === 'string' && /^https?:\\/\\//i.test(item.url))
    .map((item) => ({
      format_id: item.format_id || null,
      url: item.url,
      ext: item.ext || null,
      width: item.width || null,
      height: item.height || null,
      format_note: item.format_note || null,
      vcodec: item.vcodec || null,
      acodec: item.acodec || null,
    }));
  const directUrl = typeof info.url === 'string' && /^https?:\\/\\//i.test(info.url) ? info.url : null;
  if (!directUrl && formats.length === 0) throw new Error('yt-dlp found no direct downloadable media URLs for this post.');
  return {
    id: info.id || null, title: info.title || null, duration: info.duration ?? null,
    thumbnail: info.thumbnail || null, webpage_url: info.webpage_url || url,
    url: directUrl, formats, source: 'yt-dlp',
    note: 'Best-effort public-media URL extraction. URLs may expire. Private/login-gated content is not accessed; cookies and authentication are not used.',
  };
}


/**
 * Independent adapter using local URL parsing and the authorized official Meta
 * Graph API. It deliberately does not scrape logged-in sessions or bypass
 * Meta permissions. Native Graph fields are not guaranteed to match the old
 * third-party scraper's response field-for-field.
 */
export async function callMetaGraph(action, args = {}) {
  if (MEDIA_ACTIONS.has(action)) return resolveFacebookMedia(args.url);
  if (GEOCODING_ACTIONS.has(action)) {
    const city = String(args.city || '').trim();
    if (!city) throw new Error('city is required.');
    const now = Date.now();
    if (now - lastGeocodingRequestAt < 1000) throw new Error('OpenStreetMap Nominatim rate limit: wait at least one second between geocoding requests.');
    lastGeocodingRequestAt = now;
    const query = [city, args.country].filter(Boolean).join(', ');
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', args.exactly_one === 'true' ? '1' : '5');
    const response = await fetch(url, { headers: { 'User-Agent': 'IndependentSocialDataMCP/1.0 (geocoding; contact repository maintainer)', Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`OpenStreetMap Nominatim returned HTTP ${response.status}.`);
    const results = await response.json();
    return { results: results.map((item) => ({ latitude: item.lat, longitude: item.lon, display_name: item.display_name, osm_type: item.osm_type, osm_id: item.osm_id })), source: 'openstreetmap_nominatim', note: 'Coordinates are geocoded place coordinates; they are not Facebook Marketplace internal location identifiers.' };
  }

  if (AD_LIBRARY_ACTIONS.has(action)) {
    if (action === 'facebook_ads_countries') {
      return {
        data: AD_LIBRARY_COUNTRIES.map((code) => ({ code })),
        source: 'meta_ads_archive_documentation',
        graph_version: GRAPH_VERSION,
      };
    }
    if (action === 'facebook_ads_archive_details') {
      const id = String(args.ad_archive_id || '').trim();
      if (!/^\\d+$/.test(id)) throw new Error('ad_archive_id must be a numeric Meta Ad Library archive ID.');
      return graphRequest(GRAPH_BASE, id, adLibraryToken(), {
        fields: 'id,ad_creation_time,ad_delivery_start_time,ad_delivery_stop_time,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_descriptions,ad_snapshot_url,publisher_platforms,page_id,page_name',
      });
    }
    const result = await adLibraryRequest(args);
    if (action === 'facebook_ads_search') return result;
    const advertisers = new Map();
    for (const ad of result.data || []) {
      if (!ad.page_id) continue;
      const current = advertisers.get(ad.page_id) || { page_id: ad.page_id, page_name: ad.page_name || null, ad_count_in_result_page: 0 };
      current.ad_count_in_result_page += 1;
      advertisers.set(ad.page_id, current);
    }
    if (action === 'facebook_ads_page_details') {
      const pageId = String(args.page_id || '').trim();
      if (!/^\\d+$/.test(pageId)) throw new Error('page_id must be a numeric Facebook Page ID.');
      const page = advertisers.get(pageId);
      return {
        data: page ? [page] : [],
        source: 'meta_ads_archive_page_search',
        note: 'Partial advertiser data only. ad_count_in_result_page counts ads on this returned page, not the advertiser total. Verification, category and location are not supplied by this Ad Library query.',
        paging: result.paging || null,
      };
    }
    return { data: [...advertisers.values()], paging: result.paging || null, note: 'Advertisers are aggregated from the current Ad Library result page; ad_count_in_result_page is not the advertiser total.' };
  }

  if (LOCAL_ACTIONS.has(action)) {
    if (action === 'facebook_get_post_id') return { id: facebookObjectId(args), source: 'url_parser' };
    if (action === 'instagram_get_user_id') {
      let username = String(args.username || '').trim().replace(/^@/, '');
      if (!username && args.link) {
        let url;
        try { url = new URL(args.link); } catch { throw new Error('The supplied Instagram link is not a valid URL.'); }
        if (!/(^|\.)instagram\.com$/i.test(url.hostname)) throw new Error('Only instagram.com URLs are accepted.');
        username = url.pathname.split('/').filter(Boolean)[0] || '';
      }
      if (!username || !/^[A-Za-z0-9._]+$/.test(username)) throw new Error('Provide a valid Instagram username or profile link.');
      return { username, note: 'A username is not a numeric Instagram Graph API user ID. Use an authorized Professional account connection for Graph API data.', source: 'url_parser' };
    }
    if (action === 'instagram_get_post_id') {
      const shortcode = instagramShortcode(args);
      return { shortcode, note: 'Instagram shortcode is not the numeric media ID required by the Graph API.', source: 'url_parser' };
    }
  }

  if (PAGE_ACTIONS.has(action)) {
    const pageId = pageIdFromArgs(args);
    if (action === 'facebook_get_page_id') {
      if (args.link) {
        let url;
        try { url = new URL(args.link); } catch { throw new Error('The supplied Facebook Page link is not a valid URL.'); }
        if (!/(^|\.)facebook\.com$/i.test(url.hostname)) throw new Error('Only facebook.com Page URLs are accepted.');
      }
      return { id: pageId, source: 'configured_meta_page' };
    }
    const token = pageToken();
    if (action === 'facebook_get_page_details') {
      return graphRequest(GRAPH_BASE, pageId, token, { fields: 'id,name,username,about,category,category_list,fan_count,followers_count,link,website,phone,emails,location' });
    }
    if (action === 'facebook_get_page_posts') {
      return graphRequest(GRAPH_BASE, `${pageId}/published_posts`, token, {
        ...pageArgs(args), fields: 'id,message,created_time,permalink_url,attachments,shares,likes.summary(true),comments.summary(true)',
        since: args.after_time, until: args.before_time,
      });
    }
    if (action === 'facebook_get_page_videos') {
      return graphRequest(GRAPH_BASE, `${pageId}/videos`, token, {
        ...pageArgs(args), fields: 'id,title,description,created_time,length,permalink_url,picture,views',
      });
    }
    if (action === 'facebook_get_page_reels') {
      return graphRequest(GRAPH_BASE, `${pageId}/video_reels`, token, {
        ...pageArgs(args), fields: 'id,title,description,created_time,length,permalink_url,thumbnail_url',
      });
    }
    if (action === 'facebook_get_page_albums') {
      return graphRequest(GRAPH_BASE, `${pageId}/albums`, token, {
        ...pageArgs(args), fields: 'id,name,count,created_time,link,cover_photo',
      });
    }
  }

  if (POST_ACTIONS.has(action)) {
    const token = pageToken();
    if (action === 'facebook_get_album_items') {
      if (!args.album_id) throw new Error('album_id is required.');
      return graphRequest(GRAPH_BASE, `${args.album_id}/photos`, token, {
        ...pageArgs(args), fields: 'id,name,created_time,link,images,media_type,permalink_url',
      });
    }
    if (action === 'facebook_get_video_details') {
      const id = args.video_id;
      if (!id || !/^\d+$/.test(String(id))) throw new Error('video_id must be a numeric Facebook video ID.');
      return graphRequest(GRAPH_BASE, id, token, { fields: 'id,title,description,created_time,permalink_url,picture,length,views,from,comments.summary(true),likes.summary(true)' });
    }
    if (action === 'facebook_get_post_attachments') {
      const id = args.post_id;
      if (!id) throw new Error('post_id is required.');
      return graphRequest(GRAPH_BASE, id, token, { fields: 'id,attachments{media,type,target,url,subattachments}' });
    }
    const id = facebookObjectId(args);
    if (action === 'facebook_get_post_comments') {
      return graphRequest(GRAPH_BASE, `${id}/comments`, token, {
        ...pageArgs(args), limit: Math.min(100, Math.max(1, Number(args.limit) || 10)),
        fields: 'id,message,created_time,from,like_count,comment_count',
      });
    }
    return graphRequest(GRAPH_BASE, id, token, {
      fields: 'id,message,created_time,permalink_url,from,attachments,shares,likes.summary(true),comments.summary(true)',
    });
  }

  if (IG_ACTIONS.has(action)) {
    const igId = requiredEnv('META_IG_USER_ID');
    const token = igToken();
    if (action === 'instagram_get_profile_details') {
      return graphRequest(IG_GRAPH_BASE, igId, token, { fields: 'id,username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url' });
    }
    const payload = await graphRequest(IG_GRAPH_BASE, `${igId}/media`, token, {
      ...pageArgs(args), fields: 'id,caption,media_type,media_url,permalink,thumbnail_url,timestamp,like_count,comments_count',
    });
    if (action === 'instagram_get_profile_reels') payload.data = (payload.data || []).filter((item) => item.media_type === 'VIDEO');
    return payload;
  }

  throw new Error(`This action is not supported by the configured official Meta adapter: ${action}. No scraper fallback is enabled.`);
}

export function isMetaGraphAction(action) {
  return PAGE_ACTIONS.has(action) || POST_ACTIONS.has(action) || AD_LIBRARY_ACTIONS.has(action) || GEOCODING_ACTIONS.has(action) || LOCAL_ACTIONS.has(action) || IG_ACTIONS.has(action) || MEDIA_ACTIONS.has(action);
}
