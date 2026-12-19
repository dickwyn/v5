import assert from 'node:assert/strict';
import { test } from 'node:test';

import { about } from '../src/data/about.ts';
import { things } from '../src/data/things.ts';
import { createSiteTools, registerWebMCP } from '../src/scripts/webmcp.ts';

const posts = [
    {
        title: 'Older post',
        description: 'Learning Angular',
        date: '2020-01-01',
        slug: 'older-post',
        tags: ['Code'],
    },
    {
        title: 'New AI post',
        description: 'Code reviews',
        date: '2026-09-19',
        slug: 'new-ai-post',
        tags: ['AI', 'Code'],
    },
];
const origin = 'https://example.com';
const tools = createSiteTools(posts, origin);
const summaries = posts.map((post) => ({
    ...post,
    url: `${origin}/blog/${post.slug}`,
    markdownUrl: `${origin}/blog/${post.slug}.md`,
}));

/** @param {string} name @param {unknown} input @returns {Promise<unknown>} */
const run = async (name, input) => {
    const tool = tools.find((entry) => entry.name === name);
    assert.ok(tool);
    return tool.execute(input);
};

await test('discovers public pages using the current origin and read-only annotations', async () => {
    const result = await run('list_site_pages', {});
    assert.deepEqual(result, {
        pages: [
            { url: `${origin}/`, description: 'About Dickwyn Yong.' },
            { url: `${origin}/blog`, description: 'Published blog posts.' },
            { url: `${origin}/things`, description: 'Hardware and software Dickwyn uses.' },
            { url: `${origin}/dickwyn-resume.pdf`, description: "Dickwyn's resume (PDF)." },
            { url: `${origin}/rss.xml`, description: 'Blog RSS feed.' },
        ],
    });
    for (const tool of tools) {
        assert.ok(tool.title);
        assert.deepEqual(tool.annotations, { readOnlyHint: true });
        assert.equal(tool.inputSchema.additionalProperties, false);
    }
});

await test('lists newest posts and reports total before applying the limit', async () => {
    const result = await run('search_blog', { limit: 1 });
    assert.deepEqual(result, { total: 2, posts: [summaries[1]] });
    assert.deepEqual(await run('search_blog', {}), { total: 2, posts: summaries.toReversed() });
    assert.equal(posts[0].slug, 'older-post');
});

await test('returns the public bio and links from the same source as the homepage', async () => {
    assert.deepEqual(await run('get_about', {}), {
        name: 'Dickwyn Yong',
        url: `${origin}/`,
        bio: about.paragraphs.map((paragraph) => paragraph.map((part) => part.text).join('')),
        links: [
            { name: 'Microsoft', url: 'https://microsoft.com' },
            { name: 'malaysia', url: 'https://www.malaysia.travel' },
            { name: 'arizona state university', url: 'https://www.asu.edu' },
            { name: 'youtube', url: 'https://www.youtube.com/dickwyn' },
        ],
    });
});

await test('returns the complete things data including nested notes and external links', async () => {
    assert.deepEqual(await run('get_things', {}), {
        url: `${origin}/things`,
        sections: things,
    });
    assert.deepEqual(
        things.map((section) => section.name),
        ['every day carry', 'hardware', 'software']
    );
});

await test('about and things tools reject invalid inputs and unexpected properties', async () => {
    for (const name of ['get_about', 'get_things']) {
        for (const input of [null, [], 'query', { query: 'Microsoft' }, { url: origin }]) {
            await assert.rejects(() => run(name, input));
        }
    }
});

await test('searches title, description and tags without case sensitivity', async () => {
    for (const query of [' NEW ai ', 'Reviews', 'AI']) {
        const result = await run('search_blog', { query });
        assert.deepEqual(result, { total: 1, posts: [summaries[1]] });
    }
    assert.deepEqual(await run('search_blog', { query: 'Angular', tag: ' code ' }), {
        total: 1,
        posts: [summaries[0]],
    });
    assert.deepEqual(await run('search_blog', { tag: 'A' }), { total: 0, posts: [] });
    assert.deepEqual(await run('search_blog', { query: 'no matches' }), { total: 0, posts: [] });
});

await test('enforces limits, string lengths and input shapes at runtime', async () => {
    for (const input of [
        null,
        [],
        'query',
        { limit: 0 },
        { limit: 21 },
        { limit: 1.5 },
        { limit: '1' },
        { limit: null },
        { query: 1 },
        { query: 'x'.repeat(201) },
        { tag: 'x'.repeat(101) },
        { unexpected: true },
    ]) {
        await assert.rejects(() => run('search_blog', input));
    }
    assert.deepEqual(await run('search_blog', { limit: 20, query: 'x'.repeat(200) }), {
        total: 0,
        posts: [],
    });
    await assert.rejects(() => run('list_site_pages', { unexpected: true }));
});

await test('reads only known posts and forwards the execution cancellation signal', async () => {
    const controller = new AbortController();
    const readTool = createSiteTools(posts, origin, async (url, options) => {
        assert.equal(url, `${origin}/blog/new-ai-post.md`);
        assert.equal(options?.signal, controller.signal);
        return new Response('# New AI post\n\nPost body.');
    }).find((tool) => tool.name === 'read_blog_post');
    assert.ok(readTool);
    const result = await readTool.execute({ slug: 'new-ai-post' }, { signal: controller.signal });
    assert.deepEqual(result, { ...summaries[1], markdown: '# New AI post\n\nPost body.' });
    for (const slug of ['../debug', 'draft', 'https://evil.example/post', '', 42]) {
        await assert.rejects(() => readTool.execute({ slug }));
    }
    await assert.rejects(() => readTool.execute({}));
});

await test('surfaces HTTP, network and cancellation errors rather than returning success', async () => {
    for (const fetchPost of [
        async () => new Response('Not found', { status: 404 }),
        async () => {
            throw new Error('Network unavailable');
        },
        async () => {
            throw new DOMException('Cancelled', 'AbortError');
        },
    ]) {
        const readTool = createSiteTools(posts, origin, fetchPost).find(
            (tool) => tool.name === 'read_blog_post'
        );
        assert.ok(readTool);
        await assert.rejects(() => readTool.execute({ slug: 'older-post' }));
    }
});

await test('unsupported browsers do not read metadata or make requests', async () => {
    await registerWebMCP(
        {
            getElementById: () => {
                throw new Error('Should not access metadata');
            },
        },
        origin
    );
});

await test('registers all tools via document.modelContext', async () => {
    /** @type {ReturnType<typeof createSiteTools>} */
    const registered = [];
    await registerWebMCP(
        {
            modelContext: {
                /** @param {ReturnType<typeof createSiteTools>[number]} tool */
                registerTool: async (tool) => {
                    registered.push(tool);
                },
            },
            getElementById: () => ({ textContent: JSON.stringify(posts) }),
        },
        origin
    );
    assert.deepEqual(
        registered.map((tool) => tool.name),
        tools.map((tool) => tool.name)
    );
});

await test('invalid metadata and registration failures are surfaced', async () => {
    const modelContext = { registerTool: async () => {} };
    for (const textContent of [null, 'bad json', '{}', '[{"title":"Incomplete"}]']) {
        await assert.rejects(() =>
            registerWebMCP({ modelContext, getElementById: () => ({ textContent }) }, origin)
        );
    }
    await assert.rejects(
        () =>
            registerWebMCP(
                {
                    modelContext: {
                        registerTool: async () => {
                            throw new Error('Registration failed');
                        },
                    },
                    getElementById: () => ({ textContent: JSON.stringify(posts) }),
                },
                origin
            ),
        /Registration failed/
    );
});
