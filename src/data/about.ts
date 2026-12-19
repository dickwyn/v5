interface BioPart {
    text: string;
    url?: string;
}

export const about: { name: string; paragraphs: BioPart[][] } = {
    name: 'Dickwyn Yong',
    paragraphs: [
        [
            {
                text: "i'm a software engineer passionate about creating secure and delightful web experiences. at ",
            },
            { text: 'Microsoft', url: 'https://microsoft.com' },
            {
                text: ", i focus on developing fraud protection solutions that help protect the company's digital ecosystem.",
            },
        ],
        [
            { text: 'i was born and raised in ' },
            { text: 'malaysia', url: 'https://www.malaysia.travel' },
            { text: ' and earned my computer science degree from ' },
            { text: 'arizona state university', url: 'https://www.asu.edu' },
            { text: '. i used to share how technology impacts everyday life on my ' },
            { text: 'youtube', url: 'https://www.youtube.com/dickwyn' },
            {
                text: ' channel, documenting my journey through the intersection of tech and daily experiences.',
            },
        ],
        [
            {
                text: "beyond work, i'm currently into weightlifting and running as i train my way to a full marathon. my other interests include formula 1, airplanes, credit cards, photography, videography, traveling, and trying out new food spots - basically anything that mixes curiosity with a bit of adventure.",
            },
        ],
    ],
};
