import type { APIRoute } from 'astro';

import { renderOgImage } from '../utils/og';

export const GET: APIRoute = async () => {
    const png = await renderOgImage({
        title: 'Dickwyn Yong',
        subtitle:
            'Software engineer and content creator writing about web engineering, technology, and life.',
        meta: 'Software Engineer & Content Creator',
    });

    return new Response(new Uint8Array(png), {
        headers: { 'Content-Type': 'image/png' },
    });
};
