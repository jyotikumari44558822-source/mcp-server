# Remaining action coverage assessment

This document is reconciled with the current runtime adapter in `src/providers/metaGraph.js` and the 50 registered actions in `src/tools.js`.

## Current coverage

The adapter recognizes **24 of 50 actions**. Recognition means the action has a local parser, a local resolver, or a Graph API request path; it does **not** mean legacy SocialAPIs response parity.

| Runtime source | Actions | Count | Important limitation |
|---|---|---:|---|
| Official Meta Graph API — Facebook Page | `facebook_get_page_id`, `facebook_get_page_details`, `facebook_get_page_posts`, `facebook_get_page_videos`, `facebook_get_page_reels`, `facebook_get_page_albums` | 6 | Requires configured Page ID/token and the relevant Page permissions/features. |
| Official Meta Graph API — posts/media/comments | `facebook_get_album_items`, `facebook_get_post_details`, `facebook_get_post_attachments`, `facebook_get_video_details`, `facebook_get_post_comments` | 5 | Requires a token that can read the object. Public Page comment IDs may be withheld without the Page's MODERATE task. |
| Meta Ad Library API / local documented metadata | `facebook_ads_search`, `facebook_ads_keywords`, `facebook_ads_page_details`, `facebook_ads_archive_details`, `facebook_ads_countries` | 5 | Page details are only an aggregation of the current search result page; archive-by-ID has not been live-credential validated. |
| OpenStreetMap Nominatim | `facebook_marketplace_city_coordinates` | 1 | Returns geographic coordinates, not Facebook Marketplace internal location IDs. |
| Local URL parsing | `facebook_get_post_id`, `instagram_get_user_id`, `instagram_get_post_id` | 3 | Instagram username/shortcode are not numeric Graph API IDs. |
| Official Instagram Graph API | `instagram_get_profile_details`, `instagram_get_profile_posts`, `instagram_get_profile_reels` | 3 | Only the configured Professional account's accessible media; VIDEO filtering is not a full consumer Reels feed. |
| Local yt-dlp resolver | `facebook_download_media` | 1 | Best-effort public media URL extraction; executable is optional and not bundled. |
| **Total** | | **24** | No full SocialAPIs response/behavior parity claim. |

## Remaining 26 actions

| Action | Candidate source | Assessment / blocker | Safe decision |
|---|---|---|---|
| `facebook_get_group_id` | Meta Graph API | No general public Group URL-to-content-ID workflow for ordinary apps. | Unsupported until an approved provider and permission model are verified. |
| `facebook_get_group_details` | Meta Graph API | No general public group profile/member-count equivalent. | Unsupported. |
| `facebook_get_group_posts` | Meta Graph API | No general public group feed equivalent for ordinary apps. | Unsupported; do not scrape public HTML as a substitute. |
| `facebook_get_group_videos` | Meta Graph API | Depends on unsupported general group feed access. | Unsupported. |
| `facebook_get_group_albums` | Meta Graph API | Depends on unsupported general group content access. | Unsupported. |
| `facebook_get_post_details_extended` | Meta Graph API | Can return authorized post fields, but cannot guarantee legacy HD/SD download URLs, audio metadata, view counts and verification status together. | Not enabled; Graph fields alone are not equivalent. |
| `facebook_get_comment_replies` | Meta Graph API | Graph supports `/{comment-id}/comments`, but the current action takes SocialAPIs-specific `comment_feedback_id` and `expansion_token`; these are not proven Graph comment IDs/tokens. | Not enabled until a real Graph comment ID is available through a schema-compatible, validated path. |
| `facebook_search_pages` | Meta Graph API | Page lookup is permission/feature-gated; no verified unrestricted keyword search equivalent in the current adapter. | Do not claim generic Page search. |
| `facebook_search_people` | Meta Graph API | General people/profile search is not exposed as an equivalent standard Graph API search. | Unsupported; no personal-profile scraping. |
| `facebook_search_locations` | OpenStreetMap Nominatim | OSM finds geographic places, not Facebook `location_uid` identifiers. | Not equivalent; do not return OSM IDs as Facebook UIDs. |
| `facebook_search_posts` | Meta Graph API | Page-owned/authorized posts can be read; global public keyword search is not equivalent. | Unsupported for global search. |
| `facebook_search_videos` | Meta Graph API | Page video edges are not global keyword video search. | Unsupported. |
| `facebook_marketplace_search` | Meta Marketplace APIs | No general public consumer listing-search API identified. | Unsupported unless an eligible partner API is explicitly configured. |
| `facebook_marketplace_listing` | Meta Marketplace APIs | No general public detail API for arbitrary consumer listings identified. | Unsupported. |
| `facebook_marketplace_seller` | Meta Marketplace APIs | No general public arbitrary seller-profile API identified. | Unsupported. |
| `facebook_marketplace_categories` | Meta Marketplace APIs | No verified stable public category taxonomy fixture/source in this project. | Do not invent category IDs or slugs. |
| `facebook_marketplace_vehicles` | Meta Marketplace APIs | No general public vehicle listing-search API identified. | Unsupported. |
| `facebook_marketplace_rentals` | Meta Marketplace APIs | No general public rental listing-search API identified. | Unsupported. |
| `instagram_get_profile_highlights` | Instaloader | Public project supports highlight retrieval, but requires Instagram login/session and is not the official Graph API. | Opt-in local session integration only; not enabled by default. |
| `instagram_get_highlight_details` | Instaloader | Same login/session and platform-change limitations. | Opt-in only; not enabled. |
| `instagram_get_post_details` | Instagram Graph API | Can retrieve media for an authorized Professional account; arbitrary shortcode lookup is not a general supported equivalent. | Support only after an authorized media-ID mapping is available. |
| `instagram_get_reels_feed` | Instagram Graph API | Personalized consumer Reels feed is not an official Graph API edge. | Unsupported. |
| `instagram_get_reels_by_audio` | Instagram Graph API | No general Graph API audio-cluster search equivalent identified. | Unsupported. |
| `instagram_popular_search` | Instagram Graph API | No equivalent mixed search for public users, hashtags and places identified. | Unsupported. |
| `instagram_get_location_posts` | Instaloader | Location-post retrieval is session-backed and can be rate-limited or broken by platform changes. | Opt-in local session integration only; not enabled. |
| `instagram_get_nearby_locations` | OpenStreetMap Nominatim | OSM returns geographic places, not Instagram location objects/IDs. | Not equivalent; could only be a separately named OSM feature. |

## Public projects and official references

- Meta Graph API: https://developers.facebook.com/docs/graph-api/reference/
- Meta Page reference and permission requirements: https://developers.facebook.com/docs/graph-api/reference/page/
- Meta Object Comments edge: https://developers.facebook.com/docs/graph-api/reference/object/comments/
- Meta Ad Library `ads_archive`: https://developers.facebook.com/docs/graph-api/reference/ads_archive/
- yt-dlp: https://github.com/yt-dlp/yt-dlp
- Instaloader: https://github.com/instaloader/instaloader
- OpenStreetMap Nominatim: https://github.com/osm-search/Nominatim

## Compatibility and safety rules

1. Keep the 12 MCP tool groups, all 50 action names and all input schemas unchanged.
2. Adapter recognition is not proof of response parity. Compare fields, pagination, errors and semantics before calling an action supported.
3. Never manufacture IDs, counts, media URLs, metadata or empty-success payloads for unavailable capabilities.
4. Do not add SocialAPIs as a hidden fallback or a paid hosted provider without explicit approval.
5. Do not scrape private/login-gated content, reuse session cookies without opt-in, evade rate limits, or bypass Meta permissions.
6. Conditional integrations need mocked request/response, pagination, permission-error and missing-credential tests before activation.
7. No live Meta credentials or live yt-dlp binary are available in the current validation evidence; live API compatibility remains unverified.

## Next safe implementation work

The remaining 26 actions are not interchangeable with the nearby APIs listed above. The next coding work should therefore focus on:
- adding fixture-backed tests for the 24 currently recognized actions;
- validating Meta Ad Library request parameters and the archive-ID retrieval path against current official docs and a permitted test account;
- only then considering narrowly scoped additions whose input identifiers and output semantics can be proven without changing the registered action schemas.
