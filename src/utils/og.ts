import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';

const require = createRequire(import.meta.url);

interface OgCardOptions {
    title: string;
    subtitle?: string;
    meta?: string;
    tags?: string[];
}

type SatoriElement = Parameters<typeof satori>[0];

interface VNode {
    type: string;
    props: {
        style?: Record<string, string | number>;
        children?: string | VNode | (VNode | string)[];
    };
}

let fontsPromise: Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> | undefined;

const loadFonts = () => {
    fontsPromise ??= Promise.all([
        readFile(require.resolve('@fontsource/inter/files/inter-latin-400-normal.woff')),
        readFile(require.resolve('@fontsource/inter/files/inter-latin-700-normal.woff')),
    ]).then(([regular, bold]) => ({
        regular: regular.buffer.slice(regular.byteOffset, regular.byteOffset + regular.byteLength),
        bold: bold.buffer.slice(bold.byteOffset, bold.byteOffset + bold.byteLength),
    }));

    return fontsPromise;
};

const h = (
    type: string,
    style: Record<string, string | number>,
    children?: string | VNode | (VNode | string)[]
): VNode => ({
    type,
    props: {
        style,
        ...(children !== undefined ? { children } : {}),
    },
});

export const renderOgImage = async ({
    title,
    subtitle,
    meta,
    tags = [],
}: OgCardOptions): Promise<Uint8Array> => {
    const fonts = await loadFonts();

    const bodyChildren: VNode[] = [
        h(
            'div',
            {
                display: 'flex',
                fontSize: title.length > 52 ? 50 : 60,
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: '-0.03em',
                color: '#ffffff',
                maxWidth: 1040,
            },
            title
        ),
    ];

    if (subtitle !== undefined && subtitle !== '') {
        const clippedSubtitle =
            subtitle.length > 155 ? `${subtitle.slice(0, 152).trimEnd()}...` : subtitle;
        bodyChildren.push(
            h(
                'div',
                {
                    display: 'flex',
                    fontSize: 26,
                    fontWeight: 400,
                    lineHeight: 1.45,
                    color: '#a3a3a3',
                    marginTop: 22,
                    maxWidth: 1040,
                },
                clippedSubtitle
            )
        );
    }

    const footerChildren: VNode[] = [
        h(
            'div',
            {
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                fontSize: 22,
                color: '#a3a3a3',
            },
            meta ?? 'dickwyn.com'
        ),
    ];

    if (tags.length > 0) {
        footerChildren.push(
            h(
                'div',
                {
                    display: 'flex',
                    gap: 10,
                },
                tags.slice(0, 4).map((tag) =>
                    h(
                        'div',
                        {
                            display: 'flex',
                            fontSize: 16,
                            color: '#d4d4d4',
                            border: '1px solid #404040',
                            borderRadius: 999,
                            padding: '6px 14px',
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                        },
                        tag
                    )
                )
            )
        );
    }

    const tree = h(
        'div',
        {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxSizing: 'border-box',
            width: 1200,
            height: 630,
            backgroundColor: '#0a0a0a',
            padding: '56px 80px',
            fontFamily: 'Inter',
            borderTop: '10px solid #d84c4c',
        },
        [
            h(
                'div',
                {
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    fontSize: 26,
                    fontWeight: 700,
                    color: '#d84c4c',
                    letterSpacing: '-0.02em',
                },
                'dickwyn.com'
            ),
            h(
                'div',
                {
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    flexGrow: 1,
                    width: 1040,
                },
                bodyChildren
            ),
            h(
                'div',
                {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: 1040,
                    borderTop: '1px solid #262626',
                    paddingTop: 24,
                },
                footerChildren
            ),
        ]
    );

    const svg = await satori(tree as unknown as SatoriElement, {
        width: 1200,
        height: 630,
        fonts: [
            {
                name: 'Inter',
                data: fonts.regular,
                weight: 400,
                style: 'normal',
            },
            {
                name: 'Inter',
                data: fonts.bold,
                weight: 700,
                style: 'normal',
            },
        ],
    });

    const resvg = new Resvg(svg, {
        fitTo: {
            mode: 'width',
            value: 1200,
        },
    });

    return resvg.render().asPng();
};
