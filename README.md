# Independent Social Data MCP Server

An independently operated fork of the original SocialAPIs MCP server. The original
MIT license and upstream copyright notices remain in the repository. This fork
keeps the existing MCP interface while separating it from the original hosted
SocialAPIs catalog and REST service.

## Current status

**This project is a backend-integration foundation, not a working replacement
for SocialAPIs yet.** The 12 grouped MCP tools and 50 action definitions remain
in `src/groups.js` and `src/tools.js`. Tool names, action names, input schemas,
and route mappings have not been changed.

- Tool catalog: loaded locally; no SocialAPIs catalog request is made.
- Data execution: requires your own compatible service at `DATA_BACKEND_URL`.
- Backend secret: optional `DATA_BACKEND_TOKEN`, stored only on the MCP host.
- Official Meta Graph adapter: implemented for a narrow Facebook Page, Instagram Professional, Meta Ad Library and geocoding subset (see below).
- Optional public Facebook media URL resolver: uses a separately installed local yt-dlp executable; no login cookies or private-content access.
- ChatGPT OAuth 2.1 / PKCE: not implemented; incoming bearer-token handling is
  not production authentication. Do not expose this server publicly.

See [the 50-route provider contract](docs/backend-provider-contract.md).

## Run locally

Requires Node.js 18 or later.

```bash
npm install
cp .env.example .env
npm run serve
```

Set `DATA_BACKEND_URL` to an HTTPS backend that implements the route contract. If it is unset, the built-in official Meta adapter handles only the actions listed below when their `META_*` credentials are configured.
Set `DATA_BACKEND_TOKEN` only if that backend requires a server-to-server
Bearer credential. Never put this backend secret in ChatGPT or a client config.

If no backend URL is configured, supported Meta actions use the built-in Graph adapter; all other actions return an explicit unsupported/configuration error. Tool discovery remains available.

## Built-in official Meta Graph API subset

Configure `META_PAGE_ID` and `META_PAGE_ACCESS_TOKEN` to enable `facebook_get_page_id`, `facebook_get_page_details`, `facebook_get_page_posts`, `facebook_get_page_videos`, `facebook_get_page_reels`, and `facebook_get_page_albums` for that authorized Page. The adapter also supports album photos, Page-token-visible post details/attachments/video details/comments, local Facebook/Instagram URL parsing, a limited official Meta Ad Library search/advertiser aggregation path (requires separate `META_AD_LIBRARY_ACCESS_TOKEN` approval), and OpenStreetMap city geocoding for Marketplace search coordinates; see the provider contract for exact limitations. Configure `META_IG_USER_ID` plus `META_IG_ACCESS_TOKEN` (or the Page token where the selected Meta login mode allows it) to enable `instagram_get_profile_details`, `instagram_get_profile_posts`, and `instagram_get_profile_reels` for a Professional account. Instagram URL parsing returns a username or shortcode only, not a Graph API numeric ID.

### Optional public Facebook media URL resolver

`facebook_download_media` can use a locally installed `yt-dlp` executable to resolve direct media URLs for accessible public Facebook and `fb.watch` links. Install yt-dlp on the MCP host and ensure it is on `PATH`, or set `YT_DLP_PATH` to its executable. The resolver runs metadata-only (`--dump-single-json` / `--skip-download`), does not read browser cookies or credentials, rejects non-Facebook URL hosts, and has a 45-second process timeout. Direct media URLs may expire; Facebook changes can break extraction. It does not bypass login walls, private-content restrictions or access controls. See [yt-dlp's official options](https://github.com/yt-dlp/yt-dlp#usage-and-options).

This adapter returns Meta Graph API native JSON inside the existing MCP result envelope; it does not yet reproduce the former scraper provider's field-by-field response format. A Page ID is explicitly configured; a supplied URL is not scraped or resolved. Every other legacy action remains unsupported by this adapter and requires a separate authorized provider. Meta permissions and app review apply. See [Meta's Page API requirements](https://developers.facebook.com/docs/graph-api/reference/page/).

## MCP endpoint

When hosted behind HTTPS, the MCP endpoint is `/mcp`. Before connecting it to
ChatGPT, implement and verify OAuth 2.1 authorization-code flow with PKCE,
protected-resource metadata, authorization-server metadata, resource/audience
validation, expiry and scope checks. The current token-presence check is only
temporary and must not be treated as secure authentication.

## Tests

```bash
npm run test:unit
```

The unit tests assert that all 50 actions remain represented in the 12 grouped
tools and that catalog startup is local. Run them in the deployment/build
environment before release.

## Project boundaries

This MCP server is the protocol/interface layer. The independent provider
backend is a separate integration layer and must return the established action
response contract. Do not invent data when Meta or another authorized source
does not expose an action. Return a clear unsupported/permission error instead.

Meta Graph API availability depends on app review, account type, permissions,
and the user's authorized assets. It is not a general-purpose API for arbitrary
people search, all public groups, consumer Instagram profiles, or Marketplace.
Unofficial scraping is not represented as an equivalent or guaranteed source.

## License and attribution

This repository is a derivative fork. See the retained MIT license and upstream
copyright notices for the original work's license and attribution terms.
