const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v26.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const IG_GRAPH_BASE = `https://graph.instagram.com/${GRAPH_VERSION}`;

const PAGE_ACTIONS = new Set([
  'facebook_get_page_id',
  'facebook_get_page_details',
  'facebook_get_page_posts',
  'facebook_get_page_videos',
  'facebook_get_page_reels',
]);
const IG_ACTIONS = new Set([
  'instagram_get_profile_details',
  'instagram_get_profile_posts',
  'instagram_get_profile_reels',
]);

export function metaGraphCapabilities() {
  return {
    facebookPages: Boolean(process.env.META_PAGE_ID && process.env.META_PAGE_ACCESS_TOKEN),
    instagramProfessional: Boolean(process.env.META_IG_USER_ID && (process.env.META_IG_ACCESS_TOKEN || process.env.META_PAGE_ACCESS_TOKEN)),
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
  const supplied = args.profile_id;
  if (supplied && configured && supplied !== configured) {
    throw new Error('This Meta Graph connection is configured for a different Page ID.');
  }
  if (supplied && !configured) return supplied;
  return requiredEnv('META_PAGE_ID');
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
  return {
    limit: Math.min(100, Math.max(1, Number(args.limit) || 25)),
    after: args.end_cursor || undefined,
  };
}

/**
 * A deliberately narrow official-API adapter. It never falls back to scraping.
 * Returns the Graph API's native JSON response under the existing MCP result
 * envelope; unsupported legacy actions fail explicitly.
 */
export async function callMetaGraph(action, args = {}) {
  if (PAGE_ACTIONS.has(action)) {
    const pageId = pageIdFromArgs(args);
    const token = requiredEnv('META_PAGE_ACCESS_TOKEN');
    if (action === 'facebook_get_page_id') {
      return { id: pageId, source: 'meta_graph_api' };
    }
    if (action === 'facebook_get_page_details') {
      return graphRequest(GRAPH_BASE, pageId, token, {
        fields: 'id,name,username,about,category,category_list,fan_count,followers_count,link,website,phone,emails,location',
      });
    }
    if (action === 'facebook_get_page_posts') {
      return graphRequest(GRAPH_BASE, `${pageId}/published_posts`, token, {
        ...pageArgs(args),
        fields: 'id,message,created_time,permalink_url,attachments,shares,likes.summary(true),comments.summary(true)',
        since: args.after_time,
        until: args.before_time,
      });
    }
    if (action === 'facebook_get_page_videos') {
      return graphRequest(GRAPH_BASE, `${pageId}/videos`, token, {
        ...pageArgs(args),
        fields: 'id,title,description,created_time,length,permalink_url,picture,views',
      });
    }
    if (action === 'facebook_get_page_reels') {
      return graphRequest(GRAPH_BASE, `${pageId}/video_reels`, token, {
        ...pageArgs(args),
        fields: 'id,title,description,created_time,length,permalink_url,thumbnail_url',
      });
    }
  }

  if (IG_ACTIONS.has(action)) {
    const igId = requiredEnv('META_IG_USER_ID');
    const token = process.env.META_IG_ACCESS_TOKEN || requiredEnv('META_PAGE_ACCESS_TOKEN');
    if (action === 'instagram_get_profile_details') {
      return graphRequest(IG_GRAPH_BASE, igId, token, {
        fields: 'id,username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url',
      });
    }
    if (action === 'instagram_get_profile_posts' || action === 'instagram_get_profile_reels') {
      const fields = 'id,caption,media_type,media_url,permalink,thumbnail_url,timestamp,like_count,comments_count';
      const payload = await graphRequest(IG_GRAPH_BASE, `${igId}/media`, token, {
        ...pageArgs(args), fields,
      });
      if (action === 'instagram_get_profile_reels') {
        payload.data = (payload.data || []).filter((item) => item.media_type === 'VIDEO');
      }
      return payload;
    }
  }

  throw new Error(`This action is not supported by the official Meta Graph adapter yet: ${action}. No scraper fallback is enabled.`);
}

export function isMetaGraphAction(action) {
  return PAGE_ACTIONS.has(action) || IG_ACTIONS.has(action);
}
