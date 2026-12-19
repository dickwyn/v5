import type { APIRoute } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';

import { formatDate } from '../../../utils';
import { renderOgImage } from '../../../utils/og';

export async function getStaticPaths() {
    const entries = await getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft);

    return entries.map((post) => ({
        params: { slug: post.data.slug },
        props: { post },
    }));
}

export const GET: APIRoute<{ post: CollectionEntry<'blog'> }> = async ({ props }) => {
    const { title, subtitle, description, date, tags } = props.post.data;
    const png = await renderOgImage({
        title,
        subtitle: subtitle ?? description,
        meta: formatDate(date),
        tags,
    });

    return new Response(new Uint8Array(png), {
        headers: { 'Content-Type': 'image/png' },
    });
};
