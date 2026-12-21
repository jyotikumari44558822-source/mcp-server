# Independent backend route contract

This repository owns the MCP contract. The 12 grouped tools and 50 action names,
input schemas, HTTP methods and route paths remain defined in `src/groups.js`
and `src/tools.js`. A provider backend must implement these routes or provide
an adapter that preserves their request and response contract.

The MCP server forwards the resolved action's original HTTP method, path and
arguments to `DATA_BACKEND_URL`. It does not scrape Meta itself and does not
pretend that unsupported official APIs are available.

## Route inventory

| Action | Method | Required provider route |
|---|---:|---|
| `facebook_get_page_id` | GET | `/facebook/pages/id` |
| `facebook_get_page_details` | GET | `/facebook/pages/details` |
| `facebook_get_page_posts` | GET | `/facebook/pages/posts` |
| `facebook_get_page_videos` | GET | `/facebook/pages/videos` |
| `facebook_get_page_albums` | GET | `/facebook/pages/albums` |
| `facebook_get_page_reels` | GET | `/facebook/pages/reels` |
| `facebook_get_group_id` | GET | `/facebook/groups/id` |
| `facebook_get_group_details` | GET | `/facebook/groups/details` |
| `facebook_get_group_posts` | GET | `/facebook/groups/posts` |
| `facebook_get_group_videos` | GET | `/facebook/groups/videos` |
| `facebook_get_group_albums` | GET | `/facebook/groups/albums` |
| `facebook_get_album_items` | GET | `/facebook/albums/items` |
| `facebook_get_post_id` | GET | `/facebook/posts/id` |
| `facebook_get_post_details` | GET | `/facebook/posts/details` |
| `facebook_get_post_details_extended` | GET | `/facebook/posts/details/extended` |
| `facebook_get_post_attachments` | GET | `/facebook/posts/attachments` |
| `facebook_get_video_details` | GET | `/facebook/posts/video` |
| `facebook_get_post_comments` | GET | `/facebook/posts/comments` |
| `facebook_get_comment_replies` | GET | `/facebook/posts/comments/replies` |
| `facebook_search_pages` | GET | `/facebook/search/pages` |
| `facebook_search_people` | GET | `/facebook/search/people` |
| `facebook_search_locations` | GET | `/facebook/search/locations` |
| `facebook_search_posts` | GET | `/facebook/search/posts` |
| `facebook_search_videos` | GET | `/facebook/search/videos` |
| `facebook_ads_search` | POST | `/facebook/ads/search` |
| `facebook_ads_page_details` | GET | `/facebook/ads/page-details` |
| `facebook_ads_archive_details` | GET | `/facebook/ads/archive-details` |
| `facebook_ads_keywords` | GET | `/facebook/ads/keywords` |
| `facebook_ads_countries` | GET | `/facebook/ads/countries` |
| `facebook_marketplace_search` | GET | `/facebook/marketplace/search` |
| `facebook_marketplace_listing` | GET | `/facebook/marketplace/listing` |
| `facebook_marketplace_seller` | GET | `/facebook/marketplace/seller` |
| `facebook_marketplace_categories` | GET | `/facebook/marketplace/categories` |
| `facebook_marketplace_city_coordinates` | GET | `/facebook/marketplace/city-coordinates` |
| `facebook_marketplace_vehicles` | GET | `/facebook/marketplace/vehicles` |
| `facebook_marketplace_rentals` | GET | `/facebook/marketplace/rentals` |
| `facebook_download_media` | GET | `/facebook/media/download` |
| `instagram_get_user_id` | GET | `/instagram/user/id` |
| `instagram_get_profile_details` | GET | `/instagram/profile/details` |
| `instagram_get_profile_posts` | GET | `/instagram/profile/posts` |
| `instagram_get_profile_reels` | GET | `/instagram/profile/reels` |
| `instagram_get_profile_highlights` | GET | `/instagram/profile/highlights` |
| `instagram_get_highlight_details` | GET | `/instagram/highlight/details` |
| `instagram_get_post_id` | GET | `/instagram/post/id` |
| `instagram_get_post_details` | GET | `/instagram/post/details` |
| `instagram_get_reels_feed` | GET | `/instagram/reels/feed` |
| `instagram_get_reels_by_audio` | GET | `/instagram/reels/audio` |
| `instagram_popular_search` | GET | `/instagram/search` |
| `instagram_get_location_posts` | GET | `/instagram/location/posts` |
| `instagram_get_nearby_locations` | GET | `/instagram/location/nearby` |

## Provider adapter requirements

- Preserve each action's existing input parameter names and validation.
- Return the established action response JSON shape; the MCP layer passes the
  provider JSON through as `result`.
- Return explicit HTTP errors for unavailable permissions, unsupported data,
  rate limits, private content and missing credentials. Never fabricate data.
- Keep Meta app credentials and provider secrets on the backend only.
- Use official Meta Graph API permissions where available. For features that
  are not exposed to an ordinary app, mark them unsupported unless an
  independently authorized data source is configured.
- Pagination cursors must be provider-specific opaque values; do not silently
  reinterpret a cursor from a different provider.
- Do not claim equivalence between unofficial scraping and Meta's official API.

## Built-in official Meta Graph subset

A narrow optional adapter lives in `src/providers/metaGraph.js`. When `DATA_BACKEND_URL` is unset, it supports only these actions for explicitly configured authorized assets:

- Facebook Page: `facebook_get_page_id`, `facebook_get_page_details`, `facebook_get_page_posts`, `facebook_get_page_videos`, `facebook_get_page_reels`, `facebook_get_page_albums`.
- Facebook album/post data: `facebook_get_album_items`, `facebook_get_post_details`, `facebook_get_post_attachments`, `facebook_get_video_details`, `facebook_get_post_comments` (only objects visible to the configured Page token).
- City coordinates: `facebook_marketplace_city_coordinates` uses OpenStreetMap Nominatim geocoding and returns latitude/longitude plus place labels. These are geographic coordinates, not Facebook's private Marketplace location tokens; Nominatim usage policy and rate limits apply.
- Meta Ad Library: `facebook_ads_search` and `facebook_ads_keywords` use the official `ads_archive` endpoint with a separate `META_AD_LIBRARY_ACCESS_TOKEN`. The keywords action aggregates advertiser IDs/names only from the current result page; it does not return lifetime advertiser totals.
- Local URL parsing (no external API call): `facebook_get_post_id`, `instagram_get_user_id` (returns username, not Graph numeric ID), and `instagram_get_post_id` (returns shortcode, not Graph media ID).
- Instagram Professional account: `instagram_get_profile_details`, `instagram_get_profile_posts`, `instagram_get_profile_reels`.
- Ad Library: `facebook_ads_search`, `facebook_ads_keywords`.
- Geocoding: `facebook_marketplace_city_coordinates` (OpenStreetMap coordinates, not Facebook-internal Marketplace location IDs).

Configure `META_PAGE_ID` + `META_PAGE_ACCESS_TOKEN`; for Ad Library queries separately configure `META_AD_LIBRARY_ACCESS_TOKEN` with the access approved by Meta. Ad Library results are limited to Meta's authorized transparency dataset and are not a general commercial ads intelligence API; for Instagram configure `META_IG_USER_ID` + `META_IG_ACCESS_TOKEN` (or a compatible Page token). `META_GRAPH_VERSION` defaults to `v27.0`. The adapter returns Graph API native JSON inside the MCP result envelope; exact parity with the old scraping provider's per-action fields is not yet established. Page URL-to-ID resolution is not scraped: the Page ID must be configured. Facebook URL parsing returns an ID only when it can reliably be extracted from the supplied URL. Instagram URL parsing returns username/shortcode only, not Graph IDs. All other actions fail explicitly rather than falling back to scraping. `facebook_get_post_details_extended` is intentionally not advertised as supported because the official API adapter cannot guarantee its additional video/audio metadata.

## Known integration boundary

This PR only establishes the independent backend boundary. It does not yet
implement the 50 data providers, Meta app review, OAuth authorization server,
or ChatGPT OAuth token validation. The MCP HTTP bearer-token check in the
current server is still a temporary presence check, not production OAuth.
Do not deploy publicly until an OAuth authorization-code + PKCE flow and
token validation are implemented and tested.
