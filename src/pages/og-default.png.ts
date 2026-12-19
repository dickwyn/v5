import type { APIRoute } from 'astro';

import { renderOgImage } from '../utils/og';

export const GET: APIRoute = async () => {
    const png = await renderOgImage({
        title: 'Dickwyn Yong',
        subtitle:
            'Software engineer and content creator writing about web engineering, technology, and life.',
        meta: 'https://dickwyn.com',
    });

    return new Response(Buffer.from(png), {
        headers: { 'Content-Type': 'image/png' },
    });
};
