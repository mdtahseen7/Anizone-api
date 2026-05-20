// Helper functions for formatting and parsing

import type { Image, Title, Episode, Search, Info, Source } from './types';

export const parseNumber = (value: unknown): number | undefined => {
  if (value == null) return undefined;
  const number_ = Number(value);
  return Number.isNaN(number_) ? undefined : number_;
};

export const parseString = (value: unknown): string | undefined => {
  if (value == null) return undefined;
  const string_ = String(value);
  return string_.length > 0 ? string_ : undefined;
};

export const parseEpisodes = (value: unknown): number | undefined => {
  const number_ = parseNumber(value);
  return number_ == null ? undefined : Math.round(number_);
};

export function formatImage(image: any): Image | undefined {
  if (!image) return undefined;

  if (typeof image === 'string') {
    return {
      aspectRatio: 1,
      small: image,
      medium: image,
      large: image,
    };
  }

  if (typeof image === 'object') {
    const imageObj = image as Record<string, string | number>;
    const url = imageObj.url || imageObj.large || imageObj.medium || imageObj.small || '';

    return {
      aspectRatio: typeof imageObj.aspectRatio === 'number' ? imageObj.aspectRatio : 1,
      small: (imageObj.small || imageObj.medium || url) as string,
      medium: (imageObj.medium || imageObj.large || url) as string,
      large: (imageObj.large || url) as string,
    };
  }

  return undefined;
}

export const getTitle = (title?: Partial<Title> | string | null): Title => {
  if (typeof title === 'string') {
    return {
      romaji: title,
      english: title,
      native: title,
    };
  }

  return {
    romaji: title?.romaji,
    english: title?.english,
    native: title?.native,
    other: title?.other,
  };
};

export function formatEpisodes(input: Partial<Episode>): Episode {
  return {
    id: input.id,
    title: input.title,
    image: formatImage(input.image),
    description: input.description,
    number: input.number,
    teaserUrl: input.teaserUrl,
    metadata: input.metadata,
    isFiller: input.isFiller,
    isRecap: input.isRecap,
  };
}

export const formatSearch = (input: Partial<Search>): Search => {
  return {
    id: input.id,
    idAl: input.idAl,
    idMal: input.idMal,
    idMdx: input.idMdx,
    title: getTitle(input.title),
    description: input.description,
    image: formatImage(input.image),
    banner: formatImage(input.banner),
    logo: formatImage(input.logo),
    airedEpisodes: parseEpisodes(input.airedEpisodes),
    totalEpisodes: parseEpisodes(input.totalEpisodes),
    year: parseNumber(input.year),
    metadata: input.metadata,
  };
};

export function formatInfo<T = any>(info: Partial<Info>): Info {
  return {
    id: info.id,
    idAl: info.idAl,
    idMal: info.idMal,
    idMdx: info.idMdx,
    year: parseNumber(info.year),
    title: getTitle(info.title),
    synonyms: info.synonyms,
    description: info.description,
    image: formatImage(info.image),
    background: formatImage(info.background),
    logo: formatImage(info.logo),
    airedEpisodes: parseEpisodes(info.airedEpisodes),
    totalEpisodes: parseEpisodes(info.totalEpisodes),
    metadata: info.metadata,
    episodes: info.episodes,
  };
}

export function formatSources(input: Partial<Source>): Source {
  return {
    headers: input.headers,
    intro: input.intro,
    outro: input.outro,
    sources: input.sources ?? [],
    subtitles: input.subtitles,
    download: input.download,
    chapters: input.chapters,
    thumbnails: input.thumbnails,
    metadata: input.metadata,
  };
}