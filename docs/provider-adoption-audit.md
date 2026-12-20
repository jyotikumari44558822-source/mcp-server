# Independent provider adoption audit

This document records the public implementation candidates inspected before adding a data adapter. It distinguishes reusable implementation patterns from endpoint coverage: none is a drop-in replacement for the existing 50-action contract.

## Candidates inspected

### 1. wsyms/meta-social-mcp
Repository: https://github.com/wsyms/meta-social-mcp
- MIT-licensed Node.js MCP server using the official Meta Graph API.
- Implements Facebook Page reads, posts, comments, Page insights, and a linked Instagram Business/Creator account.
- Uses bearer tokens in the HTTP Authorization header, derives a Page token from a user token, and reports missing permissions explicitly.
- It is a small single-operator integration, not a multi-user OAuth authorization server.
- It does not implement arbitrary Facebook Groups, people search, Marketplace, broad Facebook search, consumer Instagram profiles, or general Reels discovery.
Potential reuse: Graph API request/error-handling patterns and Page/linked-Instagram endpoint mappings. Preserve its MIT license notice and review each file before copying.

### 2. qaassimq/instagram-mcp-server
Repository: https://github.com/qaassimq/instagram-mcp-server
- Implements official Instagram Platform APIs; no private endpoints, scraping, session cookies, or password login.
- Supports Instagram Login and Facebook Login modes for professional Business/Creator accounts.
- Includes media, comments, insights, publishing, and selected discovery functions.
- Its README states that personal/consumer Instagram accounts are not supported by the Platform API.
- Uses a newer TypeScript/MCP SDK stack and Node.js 20.3+, so direct source transplantation into this Express/Node ESM project would require compatibility work.
Potential reuse: official Instagram endpoint mappings, permission requirements, pagination and capability checks. It is not a drop-in replacement for the existing 13 Instagram actions.

### 3. open-work-org/open-mcp-servers
Repository: https://github.com/open-work-org/open-mcp-servers
- Provides a Meta connector with many purpose-built tools and a separate generic Meta Graph API connector.
- Credentials are configured in the self-hosted runtime.
- Tool availability remains limited by Meta permissions and API product access.
Potential reuse: inspect individual tool implementations only where their behavior matches an existing action. A generic Graph API tool does not by itself preserve this repository's existing action schemas or output shapes.

## Compatibility decision

Keep src/tools.js and src/groups.js unchanged. Do not replace the 12 grouped tools or 50 action definitions with another project's tool catalog.

Implement provider adapters behind the current routes. Each adapter must:
1. Accept only the existing action arguments.
2. Return the established response shape, or a documented explicit unsupported/permission error.
3. Never fabricate data to imitate an unavailable endpoint.
4. Use official Meta APIs wherever they cover the requested operation.
5. Keep user tokens separate by connected account; never treat an arbitrary non-empty MCP bearer token as valid authentication.
6. Keep provider credentials out of URLs and logs.

Until a matching authorized source is implemented and tested for an action, that action must return an explicit unsupported response. Do not silently route it to scraping or claim full compatibility.

## Authentication blocker

The current fork's request handler only checks whether a caller credential is present. It does not verify signature, issuer, audience, expiry, or scopes. Also, the current provider call does not establish a verified per-user Meta identity. This is not safe for a public multi-user deployment.

ChatGPT custom MCP authentication requires an OAuth 2.1 authorization-code flow with PKCE S256, protected-resource metadata, authorization-server discovery, and token validation on each request. Prefer an established identity provider rather than implementing security-critical OAuth from scratch. The identity provider must also support secure storage/association of each user's Meta authorization.

Relevant documentation:
- https://developers.openai.com/plugins/build/auth
- https://modelcontextprotocol.org/specification/2026-07-28/basic/authorization

## Status

This audit adds no new runtime adapter and does not claim that Facebook or Instagram data retrieval is functional. The existing 50 action names and 12 grouped tools remain a stable interface while provider and authentication work proceeds.