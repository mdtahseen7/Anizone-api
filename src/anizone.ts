// AniZone Provider - Cloudflare Workers Compatible

import { load } from 'cheerio';
import type { Episode, Search, Info, Source, VideoSource, Subtitle } from './types';
import { formatEpisodes, formatSearch, formatInfo, formatSources, parseNumber } from './helpers';
import { VideoType } from './types';

// Helper to create Tailwind class selector
function cntw(classes: string): string {
  return classes.split(' ').map(c => `.${c}`).join('');
}

export interface AniZoneAirDate {
  iso: string | null;
  date: Date | null;
  unix: number | null;
}

export interface AniZoneInfoMeta {
  type: string | null;
  status: string | null;
  year: string | null;
  officialSite: string | null;
}

export interface AniZoneEpisodeMeta {
  airDate: AniZoneAirDate;
}

export interface AniZoneSearchMeta {
  genres: string[];
  format: string | null;
}

export class AniZoneProvider {
  private readonly url: string = 'https://anizone.to';
  public readonly name: string = 'AniZone';

  async search(query: string): Promise<Search[]> {
    const searchUrl = `${this.url}/anime?search=${encodeURIComponent(query)}`;

    const response = await fetch(searchUrl);

    if (!response.ok) {
      throw new Error(`${this.name} Search failed with status ${response.status}`);
    }

    const html = await response.text();
    const $ = load(html);

    const INFO_SELECTOR = `${cntw('relative flex flex-col gap-2')} span`;

    const results = $(
      cntw('relative overflow-hidden h-26 rounded-lg px-4 py-3 bg-slate-900 drop-shadow-lg')
    )
      .map((_i, element) => {
        const $element = $(element);

        const id = $element
          .find(`${cntw('h-6 inline truncate')} a`)
          .attr('href')
          ?.split('anime/')[1];
        const title = $element.find('img').attr('alt');
        const image = $element.find('img').attr('src');
        const format = $element.find(`${INFO_SELECTOR}:nth-child(1)`).text().trim();
        const year = $element.find(`${INFO_SELECTOR}:nth-child(2)`).text().trim();
        const [totalEpisodes] = $element
          .find(`${INFO_SELECTOR}:nth-child(3)`)
          .text()
          .trim()
          .split(' ');
        const genres = $element
          .find(`div${cntw('flex flex-wrap gap-2 line-clamp-1 h-6')} a`)
          .map((_i, el) => $(el).text().trim())
          .get();

        return formatSearch({
          id,
          title,
          image,
          totalEpisodes: parseNumber(totalEpisodes) ?? null,
          year: parseNumber(year),
          metadata: {
            format,
            genres,
          } as AniZoneSearchMeta,
        });
      })
      .get();

    return results;
  }

  async getInfo(id: string): Promise<Info> {
    const infoUrl = `${this.url}/anime/${id}`;
    const response = await fetch(infoUrl);

    if (!response.ok) {
      throw new Error(`${this.name} Info failed with status ${response.status}`);
    }

    const html = await response.text();
    const $ = load(html);

    const title = $('h1').text().trim();

    let type: string | undefined;
    let status: string | undefined;
    let totalEpisodes: number | undefined;
    let year: string | undefined;
    let officialSite: string | undefined;

    const metadataContainer = $('h1').next('div');

    metadataContainer.children('span').each((_, el) => {
      const $el = $(el);
      const text = $el.find('span, a').text().trim();

      if (['Web', 'TV', 'Movie', 'OVA', 'ONA', 'Special', 'Music'].includes(text)) {
        type = text;
      } else if (['Ongoing', 'Completed', 'Not yet aired'].includes(text)) {
        status = text;
      } else if (text.includes('Episodes')) {
        totalEpisodes = Number.parseInt(text.replace('Episodes', '').trim(), 10);
      } else if (/^\d{4}$/.test(text)) {
        year = text;
      } else if (text === 'Official Site') {
        officialSite = $el.find('a').attr('href');
      }
    });

    const description = $('h3:contains("Synopsis")').next('div').text().trim();

    const episodes = await this.getEpisodes(id);

    return formatInfo({
      id,
      title: {
        english: title,
        romaji: title,
      },
      description,
      totalEpisodes,
      airedEpisodes: episodes.length,
      metadata: {
        type: type ?? null,
        status: status ?? null,
        year: year ?? null,
        officialSite: officialSite ?? null,
      } as AniZoneInfoMeta,
      episodes,
    });
  }

  async getEpisodes(id: string): Promise<Episode[]> {
    const episodesUrl = `${this.url}/anime/${id}`;
    const response = await fetch(episodesUrl);

    if (!response.ok) {
      throw new Error(`${this.name} Episodes failed with status ${response.status}`);
    }

    const html = await response.text();
    const $ = load(html);

    // Use li[x-data] elements that contain episode links
    // The x-data attribute format may change (previously '{ hvr: false, fcs: false }',
    // now includes isUnsafe), so we match all li[x-data] with episode links
    const episodes = $('li[x-data]')
      .filter((_i, element) => {
        // Only keep li elements that have an episode link (href containing /anime/{id}/)
        return $(element).find(`a[href*="/anime/${id}/"]`).length > 0;
      })
      .map((i, element) => {
        const $element = $(element);

        // Get image from the first img in the element
        const img = $element.find('img').first();
        const image = img.attr('src') || null;

        // Extract teaser URL from Alpine.js :src binding
        let teaserUrl: string | null = null;
        const srcBinding = img.attr(':src')?.trim();
        const teaserMatch = srcBinding?.match(/'([^']*teaser\.webp)'/);
        if (teaserMatch) {
          teaserUrl = teaserMatch[1] ?? null;
        }

        // Extract title from img alt: "Naruto - Episode 1 : Enter: Naruto Uzumaki!"
        let title: string | null = null;
        const alt = img.attr('alt')?.trim();
        const titleMatch = alt?.match(/Episode\s+\d+\s*:\s*(.+?)\.?$/);
        if (titleMatch) {
          title = titleMatch[1] ?? null;
        }

        // Get description from the episode description span
        const description = $element
          .find('span.text-slate-100.text-sm')
          .first()
          .text()
          .trim() || null;

        // Get air date
        const airDateISO = $element.find('span:contains("-")').filter((_j, el) => {
          return /^\d{4}-\d{2}-\d{2}$/.test($(el).text().trim());
        }).first().text().trim();

        const airDate: AniZoneAirDate = {
          iso: airDateISO || null,
          date: airDateISO ? new Date(airDateISO) : null,
          unix: airDateISO ? new Date(airDateISO).getTime() : null,
        };

        const number = i + 1;
        const episodeId = btoa(`${id}/${number}`);

        return formatEpisodes({
          id: episodeId,
          title,
          image,
          description,
          number,
          teaserUrl,
          metadata: {
            airDate,
          } as AniZoneEpisodeMeta,
        });
      })
      .get();

    return episodes;
  }

  async getSources(id: string, episodeId: string): Promise<Source> {
    const episodePath = atob(episodeId);
    const sourcesUrl = `${this.url}/anime/${episodePath}`;

    const response = await fetch(sourcesUrl);

    if (!response.ok) {
      throw new Error(`${this.name} Sources failed with status ${response.status}`);
    }

    const html = await response.text();
    const $ = load(html);

    const source = $('media-player').attr('src');

    const videoSources: Partial<VideoSource>[] = [];
    if (source) {
      videoSources.push({
        url: source,
        type: VideoType.HLS,
        isM3U8: true,
      });
    }

    const poster = $('media-poster').attr('src');
    const subtitles = $('media-provider track[kind="subtitles"]')
      .map((_i, element) => {
        const $element = $(element);
        const subtitleId = $element.attr('src')?.trim().split('/')[3];
        const subtitleUrl = $element.attr('src');
        const label = $element.attr('label');
        const sourceLang = $element.attr('srclang');

        return {
          id: subtitleId,
          url: subtitleUrl,
          label,
          srcLang: sourceLang,
        };
      })
      .get() as Partial<Subtitle>[];

    const chapters = $('media-provider track[kind="chapters"]').attr('src');
    const thumbnails = $('media-video-layout').attr('thumbnails');

    const sources = formatSources({
      headers: {
        Referer: this.url,
      },
      sources: videoSources,
      subtitles,
      chapters,
      thumbnails,
      metadata: {
        image: poster,
      },
    });

    return sources;
  }
}

export const aniZone = new AniZoneProvider();