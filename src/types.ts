// Type Definitions for AniZone API

export interface Image {
  aspectRatio?: number | null;
  small?: string | null;
  medium?: string | null;
  large?: string | null;
}

export interface Title {
  english?: string | null;
  romaji?: string | null;
  native?: string | null;
  other?: string | null;
}

export interface Episode {
  id?: number | string | null;
  title?: string | null;
  image?: Image | string | null;
  description?: string | null;
  number?: number | null;
  teaserUrl?: string | null;
  metadata?: any | null;
  isFiller?: boolean | null;
  isRecap?: boolean | null;
}

export interface Search {
  id?: number | string | null;
  idMal?: number | null;
  idAl?: number | null;
  idMdx?: string | null;
  title?: Title | null;
  image?: Image | null;
  banner?: Image | null;
  logo?: Image | null;
  description?: string | null;
  airedEpisodes?: number | null;
  totalEpisodes?: number | null;
  year?: number | null;
  metadata?: any | null;
}

export interface Info {
  id?: string | number | null;
  idMal?: number | null;
  idAl?: number | null;
  idMdx?: string | number | null;
  year?: number | null;
  title?: Title | null;
  synonyms?: string[] | null;
  description?: string | null;
  image?: Image | null;
  background?: Image | null;
  logo?: Image | null;
  airedEpisodes?: number | null;
  totalEpisodes?: number | null;
  metadata?: any | null;
  episodes?: Episode[] | null;
}

export enum VideoType {
  HLS = 'hls',
  DASH = 'dash',
  MP4 = 'mp4',
}

export interface VideoSource {
  url?: string | null;
  isM3U8?: boolean | null;
  type?: VideoType | string | null;
  quality?: string | number | null;
  isDub?: boolean | null;
}

export interface Subtitle {
  id?: string | null;
  url?: string | null;
  label?: string | null;
  srcLang?: string | null;
  format?: string | null;
}

export interface IntroOutro {
  start?: number | null;
  end?: number | null;
}

export interface Download {
  url?: string | null;
  quality?: string | null;
}

export interface Source {
  headers?: Record<string, unknown> | null;
  intro?: IntroOutro | null;
  outro?: IntroOutro | null;
  sources: Partial<VideoSource>[];
  subtitles?: Partial<Subtitle>[] | null;
  download?: Partial<Download>[] | string | null;
  chapters?: string | null;
  thumbnails?: string | null;
  metadata?: any | null;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}