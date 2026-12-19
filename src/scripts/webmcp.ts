import type { WebMCP } from 'webmcp-types';

import { about } from '../data/about.ts';
import { things } from '../data/things.ts';

export interface BlogPost {
    title: string;
    description: string;
    date: string;
    slug: string;
    tags: string[];
}

interface ModelContextLike {
    registerTool: (tool: WebMCP.ModelContextTool) => Promise<void>;
}

const isModelContext = (value: unknown): value is ModelContextLike =>
    typeof value === 'object' &&
    value !== null &&
    'registerTool' in value &&
    typeof value.registerTool === 'function';

const isBlogPost = (value: unknown): value is BlogPost =>
    typeof value === 'object' &&
    value !== null &&
    'title' in value &&
    typeof value.title === 'string' &&
    'description' in value &&
    typeof value.description === 'string' &&
    'date' in value &&
    typeof value.date === 'string' &&
    'slug' in value &&
    typeof value.slug === 'string' &&
    'tags' in value &&
    Array.isArray(value.tags) &&
    value.tags.every((tag: unknown) => typeof tag === 'string');

const validateInput = (input: unknown, allowed: string[]): Record<string, unknown> => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
        throw new Error('Tool input must be an object.');
    }
    if (Object.keys(input).some((key) => !allowed.includes(key))) {
        throw new Error('Tool input contains an unknown property.');
    }
    return Object.fromEntries(Object.entries(input));
};

const optionalString = (value: unknown, name: string, maxLength: number): string => {
    if (value === undefined) {
        return '';
    }
    if (typeof value !== 'string' || value.length > maxLength) {
        throw new Error(`${name} must be a string of at most ${maxLength} characters.`);
    }
    return value.trim();
};

export const createSiteTools = (
    posts: BlogPost[],
    origin: string,
    fetchPost: typeof fetch = fetch
) => {
    const url = (path: string) => new URL(path, origin).href;
    const postSummary = (post: BlogPost) => ({
        ...post,
        url: url(`/blog/${post.slug}`),
        markdownUrl: url(`/blog/${post.slug}.md`),
    });

    return [
        {
            name: 'list_site_pages',
            title: 'List Site Pages',
            description:
                "Discover the public pages on Dickwyn Yong's personal website, with descriptions and URLs.",
            inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            annotations: { readOnlyHint: true },
            execute: (input: unknown) => {
                validateInput(input, []);
                return {
                    pages: [
                        { path: '/', description: 'About Dickwyn Yong.' },
                        { path: '/blog', description: 'Published blog posts.' },
                        { path: '/things', description: 'Hardware and software Dickwyn uses.' },
                        { path: '/dickwyn-resume.pdf', description: "Dickwyn's resume (PDF)." },
                        { path: '/rss.xml', description: 'Blog RSS feed.' },
                    ].map(({ path, description }) => ({ url: url(path), description })),
                };
            },
        },
        {
            name: 'get_about',
            title: 'Get About',
            description:
                "Get Dickwyn Yong's public bio, work, education, interests, and related links from the homepage.",
            inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            annotations: { readOnlyHint: true },
            execute: (input: unknown) => {
                validateInput(input, []);
                return {
                    name: about.name,
                    url: url('/'),
                    bio: about.paragraphs.map((paragraph) =>
                        paragraph.map((part) => part.text).join('')
                    ),
                    links: about.paragraphs.flatMap((paragraph) =>
                        paragraph.flatMap((part) =>
                            part.url === undefined ? [] : [{ name: part.text, url: part.url }]
                        )
                    ),
                };
            },
        },
        {
            name: 'get_things',
            title: 'Get Things',
            description:
                'Get the hardware, software, everyday carry, desk and YouTube equipment Dickwyn uses from the things page.',
            inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            annotations: { readOnlyHint: true },
            execute: (input: unknown) => {
                validateInput(input, []);
                return { url: url('/things'), sections: things };
            },
        },
        {
            name: 'search_blog',
            title: 'Search Blog',
            description:
                'Search published blog posts by title, description, or tags. Optionally filter by an exact tag. Omit query to list newest posts. Returns metadata and links, not full text.',
            inputSchema: {
                type: 'object',
                properties: {
                    query: { type: 'string', maxLength: 200, description: 'Text to search for.' },
                    tag: { type: 'string', maxLength: 100, description: 'Exact tag to filter by.' },
                    limit: { type: 'integer', minimum: 1, maximum: 20, default: 10 },
                },
                additionalProperties: false,
            },
            annotations: { readOnlyHint: true },
            execute: (input: unknown) => {
                const args = validateInput(input, ['query', 'tag', 'limit']);
                const query = optionalString(args.query, 'query', 200).toLowerCase();
                const tag = optionalString(args.tag, 'tag', 100).toLowerCase();
                const limit = args.limit === undefined ? 10 : args.limit;
                if (
                    typeof limit !== 'number' ||
                    !Number.isInteger(limit) ||
                    limit < 1 ||
                    limit > 20
                ) {
                    throw new Error('limit must be an integer between 1 and 20.');
                }
                const matches = posts
                    .filter(
                        (post) =>
                            `${post.title} ${post.description} ${post.tags.join(' ')}`
                                .toLowerCase()
                                .includes(query) &&
                            (tag === '' || post.tags.some((value) => value.toLowerCase() === tag))
                    )
                    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
                return {
                    total: matches.length,
                    posts: matches.slice(0, limit).map(postSummary),
                };
            },
        },
        {
            name: 'read_blog_post',
            title: 'Read Blog Post',
            description:
                'Read a published blog post as Markdown/MDX source using a slug returned by search_blog.',
            inputSchema: {
                type: 'object',
                properties: {
                    slug: { type: 'string', minLength: 1, maxLength: 200 },
                },
                required: ['slug'],
                additionalProperties: false,
            },
            annotations: { readOnlyHint: true },
            execute: async (input: unknown, options?: WebMCP.ToolExecuteCallbackOptions) => {
                const args = validateInput(input, ['slug']);
                const slug = optionalString(args.slug, 'slug', 200);
                const post = posts.find((entry) => entry.slug === slug);
                if (!post) {
                    throw new Error('Unknown published post slug. Use search_blog to find a post.');
                }
                const response = await fetchPost(url(`/blog/${post.slug}.md`), {
                    signal: options?.signal,
                });
                if (!response.ok) {
                    throw new Error(`Failed to read blog post: HTTP ${response.status}.`);
                }
                return { ...postSummary(post), markdown: await response.text() };
            },
        },
    ] satisfies WebMCP.ModelContextTool[];
};

export const registerWebMCP = async (
    page: {
        modelContext?: unknown;
        getElementById: (id: string) => { textContent: string | null } | null;
    },
    origin: string
): Promise<void> => {
    if (!isModelContext(page.modelContext)) {
        return;
    }
    const data = page.getElementById('webmcp-posts')?.textContent;
    if (data === undefined || data === null || data === '') {
        throw new Error('Missing WebMCP blog metadata.');
    }
    const posts: unknown = JSON.parse(data);
    if (!Array.isArray(posts) || !posts.every(isBlogPost)) {
        throw new Error('Invalid WebMCP blog metadata.');
    }
    const context = page.modelContext;
    await Promise.all(createSiteTools(posts, origin).map((tool) => context.registerTool(tool)));
};
