# dickwyn.com

## Prerequisites

- **Node.js**: LTS version
- [**pnpm**](https://pnpm.io/installation)

## Quick start

```sh
git clone https://github.com/dickwyn/v5.git
cd v5
pnpm install
pnpm dev
```

## Code quality

```sh
# lint
# (type-aware by default)
pnpm lint
pnpm lint:type-check

# format
pnpm fmt
pnpm fmt:check

# test
pnpm test
```

## WebMCP

Pages using the base layout expose five read-only [WebMCP](https://developer.chrome.com/docs/ai/webmcp/imperative-api) tools via `document.modelContext` (`list_site_pages`, `get_about`, `get_things`, `search_blog`, `read_blog_post`). Tool code is lazy-loaded only when `document.modelContext` is available.

Test in a WebMCP-enabled Chrome build (`chrome://flags/#enable-webmcp-testing`):

```js
const tools = await document.modelContext.getTools();
const search = tools.find((tool) => tool.name === 'search_blog');
await document.modelContext.executeTool(search, { query: 'AI', limit: 5 });
```

## Legacy versions

1. [v1](https://github.com/dickwyn/v1)
1. [v2](https://github.com/dickwyn/v2)
1. [blog](https://github.com/dickwyn/blog)
1. [v3](https://github.com/dickwyn/v3)
1. [v4](https://github.com/dickwyn/v4)
