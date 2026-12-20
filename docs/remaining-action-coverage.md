# Remaining 30 action coverage assessment

This assessment preserves the existing 12 MCP tools and 50 action names/schemas. It does **not** claim response parity where no independent provider can supply the original fields. The current official Meta adapter covers 20 actions; the 30 below are the uncovered actions.

## Status key

- **Implementable with official Meta API (conditional):** can be added without a scraper, but requires the documented Meta app, token, permissions and any applicable review.
- **Implementable with a public local tool (conditional):** a public project can provide a limited result; it is not a drop-in replacement for the old hosted scraper.
- **No supported independent source identified:** keep the action registered, but return an explicit unsupported-capability error until a lawful provider is configured. Do not fabricate empty success data.
- **Not equivalent:** a nearby API can return useful data, but cannot satisfy the original action's semantics or response contract.

## Per-action assessment

| Action | Candidate source | Assessment / blocker | Next implementation decision |
|---|---|---|---|
| facebook_get_group_id | Meta Graph API | **No supported independent source identified.** The legacy Groups API was deprecated; ordinary Graph API does not resolve arbitrary group URLs to usable IDs for group content access. | Keep explicit unsupported status; do not scrape group pages or silently add a paid hosted API. |
| facebook_get_group_details | Meta Graph API | **No supported independent source identified.** No general public-group profile/member-count endpoint equivalent to the legacy scraper. | Unsupported until an approved provider with group permissions is selected. |
| facebook_get_group_posts | Meta Graph API | **No supported independent source identified.** No general public-group feed endpoint for ordinary apps. | Unsupported; do not infer posts from public HTML. |
| facebook_get_group_videos | Meta Graph API | **No supported independent source identified.** Same group-feed access restriction. | Unsupported. |
| facebook_get_group_albums | Meta Graph API | **No supported independent source identified.** Same group content access restriction. | Unsupported. |
| facebook_get_post_details_extended | Meta Graph API | **Partial / not equivalent.** Graph post fields can return authorized post details and attachments, but not guaranteed HD/SD download URLs, audio metadata or verification fields in the legacy shape. | Can add an explicitly partial Graph response only if action docs disclose missing fields; no fabricated parity. |
| facebook_get_comment_replies | Meta Graph API | **Conditional partial.** Graph API supports comment reply edges when the supplied value is a real Graph comment ID and the token can read the parent content. The legacy `comment_feedback_id` and `expansion_token` are SocialAPIs-specific and cannot be assumed to be Graph IDs/tokens. | Do not treat the legacy feedback ID as a Graph ID. A schema-preserving adapter needs a documented, validated ID mapping; otherwise unsupported. |
| facebook_search_pages | Meta Graph API | **Conditional / permission-gated.** Public Page discovery is not a general unrestricted search endpoint; access depends on current Meta product permissions and review. | Do not claim generic search parity. Add only after a real approved endpoint and test token are available. |
| facebook_search_people | Meta Graph API | **No supported equivalent identified.** General people/profile search is not exposed by the standard Graph API. | Unsupported; no personal-profile scraping. |
| facebook_search_locations | OpenStreetMap Nominatim | **Not equivalent.** Can find geographic places and coordinates, not Facebook internal `location_uid` values. | Keep Nominatim for geographic lookup only; do not return OSM IDs as Facebook UIDs. |
| facebook_search_posts | Meta Graph API | **No general public keyword search equivalent identified.** Page-owned posts can be read with Page permissions; that is not global post search. | Unsupported for global search. |
| facebook_search_videos | Meta Graph API | **No general public video search equivalent identified.** Page video edges are not global keyword search. | Unsupported for global search. |
| facebook_ads_page_details | Meta Ad Library API | **Partial.** Search-by-page-ID can aggregate the returned page's ad results and page name, but does not guarantee verification, category, location or total lifetime ad count. | Add only a clearly labelled partial result if output contract permits; never invent unavailable profile fields. |
| facebook_ads_archive_details | Meta Ad Library API | **Conditional.** Archived Ad objects expose documented fields, but retrieval by archive ID and the exact legacy fields/filters must be validated against the current API and token permissions. | Implement after fixture-backed request/response validation; do not assume a GET by ID works for every ad type. |
| facebook_ads_countries | Meta Ad Library API docs | **Implementable locally.** The accepted country-code enumeration is documented by Meta and can be bundled as static versioned metadata. | Add the official documented country list with a source/version note and tests. |
| facebook_marketplace_search | Meta Marketplace APIs | **No general public search API identified.** Marketplace partner APIs are restricted and are not an open consumer listing-search replacement. | Unsupported unless an eligible partner API is explicitly configured. |
| facebook_marketplace_listing | Meta Marketplace APIs | **No general public listing-detail API identified** for arbitrary consumer listings. | Unsupported. |
| facebook_marketplace_seller | Meta Marketplace APIs | **No general public seller-profile API identified** for arbitrary Marketplace sellers. | Unsupported. |
| facebook_marketplace_categories | Meta Marketplace APIs | **No verified stable public taxonomy source identified.** Categories are tied to Marketplace's internal taxonomy and may vary by market. | Do not invent category IDs/slugs; require a verified taxonomy fixture/provider. |
| facebook_marketplace_vehicles | Meta Marketplace APIs | **No general public vehicle-listing search API identified.** | Unsupported. |
| facebook_marketplace_rentals | Meta Marketplace APIs | **No general public rental-listing search API identified.** | Unsupported. |
| facebook_download_media | yt-dlp | **Implementable with limits.** Public yt-dlp supports some public Facebook media URLs, but extraction can break as site markup changes; private/login-walled media may require cookies and may fail. | Optional local executable integration only; validate Facebook URL host, never accept arbitrary URLs, do not bypass access controls, and document that result availability is best-effort. |
| instagram_get_profile_highlights | Instaloader | **Conditional, login-dependent.** Instaloader exposes highlight retrieval but requires an authenticated Instagram session; this is not the official Graph API and may break. | Do not enable by default. Consider an opt-in local session integration with secure cookie-file handling and explicit user setup. |
| instagram_get_highlight_details | Instaloader | **Conditional, login-dependent.** Same limitation as highlight listing. | Same opt-in-only decision. |
| instagram_get_post_details | Meta Instagram Graph API | **Conditional / not equivalent.** Official API can retrieve media for authorized Professional accounts; arbitrary shortcode lookup for consumer accounts is not a general supported endpoint. | Support only media owned/accessible through the configured Professional account; do not promise arbitrary public post lookup. |
| instagram_get_reels_feed | Meta Instagram Graph API | **No supported equivalent identified.** Recommended/trending feed is a personalized consumer surface, not an official Graph API edge. | Unsupported. |
| instagram_get_reels_by_audio | Meta Instagram Graph API | **No supported equivalent identified.** No general Graph API search by audio-cluster ID. | Unsupported. |
| instagram_popular_search | Meta Instagram Graph API | **No general equivalent identified.** Public user/hashtag/place discovery is limited and does not reproduce mixed top users/hashtags/places search. | Unsupported until an official permitted endpoint is verified. |
| instagram_get_location_posts | Instaloader | **Conditional, login-dependent.** Instaloader documents location-post retrieval, but it uses Instagram session-backed access and can be rate-limited or broken by platform changes. | Opt-in local session integration only; no default scraping. |
| instagram_get_nearby_locations | OpenStreetMap Nominatim | **Not equivalent.** OSM can find nearby geographic places, not Instagram internal location IDs or Instagram location objects. | Could offer a separately named OSM discovery capability, but must not pretend it is Instagram location discovery. |

## Public projects and provider references

- Meta Graph API reference: https://developers.facebook.com/docs/graph-api/reference/
- Meta Ad Library `ads_archive`: https://developers.facebook.com/docs/graph-api/reference/ads_archive/
- Meta Archived Ad fields: https://developers.facebook.com/docs/graph-api/reference/archived-ad/
- yt-dlp: https://github.com/yt-dlp/yt-dlp
- Instaloader: https://github.com/instaloader/instaloader
- OpenStreetMap Nominatim: https://github.com/osm-search/Nominatim

## Compatibility and safety rules

1. Keep the 12 MCP tool groups and all 50 action names and input schemas unchanged.
2. An action is not considered covered merely because a similarly named API exists. Verify field semantics, pagination, errors and output shape.
3. Where the official API returns only a subset, report the subset and missing fields explicitly. Never manufacture counts, IDs, URLs or metadata.
4. Do not add SocialAPIs as a hidden fallback, and do not introduce a paid hosted API without explicit user approval.
5. Do not scrape private/login-gated content, reuse session cookies without opt-in, evade rate limits, or bypass Meta permissions.
6. For conditional providers, add mocked tests for request construction, pagination, errors, and credential absence before enabling the action in the adapter allowlist.

## Current implementation scope

At this assessment stage, no new action is marked fully implemented by this document. The existing adapter remains the source of truth for runtime support. The next safe code increment is the locally versioned Ads Library country enumeration and a best-effort, opt-in yt-dlp resolver after the runtime dependency and URL validation are tested. The other actions require API permissions, credentials, or a distinct provider decision.
