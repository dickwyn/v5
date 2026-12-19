import type { APIRoute } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';

import { formatDate } from '../../../utils';
import { renderOgImage } from '../../../utils/og';

export async function getStaticPaths() {
    const posts = (await getCollection('blog')).filter(
        (post) => import.meta.env.DEV || !post.data.draft
    );

    return posts.map((post) => ({
        params: { slug: post.data.slug },
        props: { post },
    }));
}

export const GET: APIRoute<{ post: CollectionEntry<'blog'> }> = async ({ props }) => {
    const { post } = props;
    const png = await renderOgImage({
        title: post.data.title,
        subtitle: post.data.subtitle ?? post.data.description,
        meta: formatDate(post.data.date),
        tags: post.data.tags,
    });

    return new Response(Buffer.from(png), {
        headers: { 'Content-Type': 'image/png' },
    });
};
