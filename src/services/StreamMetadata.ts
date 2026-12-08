export interface StreamResolution {
  label: string;
  rank: number;
  value?: string;
}

export interface StreamMetadata {
  resolution: StreamResolution;
  year?: string;
  season?: string;
  episodes: string[];
  source?: string;
  visualTags: string[];
  encode?: string;
  audioTags: string[];
  audioChannels?: string;
  languages: string[];
  subtitles: string[];
  edition?: string;
}

const resolutionLabels: Record<string, StreamResolution> = {
  '4320p': { label: '🌌 8K UHD', rank: 6, value: '4320p' },
  '2160p': { label: '🔥 4K UHD', rank: 5, value: '2160p' },
  '4k': { label: '🔥 4K UHD', rank: 5, value: '4K' },
  '1440p': { label: '✨ QHD', rank: 4, value: '1440p' },
  '1080p': { label: '🚀 FHD', rank: 3, value: '1080p' },
  '720p': { label: '💿 HD', rank: 2, value: '720p' },
  '576p': { label: '💩 Low Quality', rank: 1, value: '576p' },
  '480p': { label: '💩 Low Quality', rank: 1, value: '480p' },
  '360p': { label: '💩 Low Quality', rank: 1, value: '360p' },
  '240p': { label: '💩 Low Quality', rank: 1, value: '240p' },
  '144p': { label: '💩 Low Quality', rank: 1, value: '144p' },
};

const htmlEntities: Record<string, string> = {
  amp: '&',
  apos: "'",
  quot: '"',
  lt: '<',
  gt: '>',
  aacute: 'á',
  Aacute: 'Á',
  acirc: 'â',
  Acirc: 'Â',
  atilde: 'ã',
  Atilde: 'Ã',
  eacute: 'é',
  Eacute: 'É',
  ecirc: 'ê',
  Ecirc: 'Ê',
  iacute: 'í',
  Iacute: 'Í',
  oacute: 'ó',
  Oacute: 'Ó',
  ocirc: 'ô',
  Ocirc: 'Ô',
  otilde: 'õ',
  Otilde: 'Õ',
  uacute: 'ú',
  Uacute: 'Ú',
  ccedil: 'ç',
  Ccedil: 'Ç',
  ndash: '-',
  mdash: '-',
  hellip: '...',
};

function getMatches(title: string, patterns: Array<[string, RegExp]>): string[] {
  return patterns.filter(([, pattern]) => pattern.test(title)).map(([label]) => label);
}

export function decodeHtmlEntities(value: string): string {
  let decoded = value;

  for (let pass = 0; pass < 2; pass++) {
    decoded = decoded.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
      if (name.startsWith('#x') || name.startsWith('#X')) {
        const codePoint = Number.parseInt(name.slice(2), 16);
        return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
      }

      if (name.startsWith('#')) {
        const codePoint = Number.parseInt(name.slice(1), 10);
        return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
      }

      return htmlEntities[name] ?? htmlEntities[name.toLowerCase()] ?? entity;
    });
  }

  return decoded;
}

export function getStreamResolution(title: string): StreamResolution {
  const match = title.match(/\b(4320p|2160p|1440p|1080p|720p|576p|480p|360p|240p|144p|4k)\b/i);
  return match ? resolutionLabels[match[1].toLowerCase()] : { label: '💩 Unknown', rank: 0 };
}

export function getStreamMetadata(rawTitle: string): StreamMetadata {
  const decodedTitle = decodeHtmlEntities(rawTitle);
  const title = decodedTitle.replace(/[._]+/g, ' ');
  const sourcePatterns: Array<[string, RegExp]> = [
    ['WEB-DL', /\bweb[ ._-]?dl\b/i],
    ['WEBRip', /\bweb[ ._-]?rip\b/i],
    ['BluRay', /\bblu[ ._-]?ray\b/i],
    ['BDRip', /\bbdrip\b/i],
    ['BRRip', /\bbrrip\b/i],
    ['Remux', /\bremux\b/i],
    ['HDTV', /\bhdtv\b/i],
    ['DVD', /\bdvd(?:rip|scr|r)?\b/i],
    ['HDCAM', /\bhdcam\b/i],
    ['HDTS', /\bhdts\b/i],
    ['CAM / TS', /\b(?:cam|telesync|telecine|ts|tc)\b/i],
  ];

  const visualTags: string[] = [];
  if (/\b(?:dolby[ ._-]?vision|dovi)\b/i.test(title) || /\bdv\b/i.test(title)) visualTags.push('Dolby Vision');
  if (/\bhdr10\+/i.test(title)) visualTags.push('HDR10+');
  else if (/\bhdr10\b/i.test(title)) visualTags.push('HDR10');
  else if (/\bhdr\b/i.test(title)) visualTags.push('HDR');
  if (/\bimax\b/i.test(title)) visualTags.push('IMAX');
  if (/\b3d\b/i.test(title)) visualTags.push('3D');
  if (/\bsdr\b/i.test(title)) visualTags.push('SDR');

  const audioTags: string[] = [];
  if (/\btrue[ ._-]?hd\b/i.test(title)) audioTags.push('TrueHD');
  if (/\batmos\b/i.test(title)) audioTags.push('Atmos');
  if (/\bdts[ ._-]?hd\b/i.test(title)) audioTags.push('DTS-HD');
  else if (/\bdts[ ._-]?x\b/i.test(title)) audioTags.push('DTS:X');
  else if (/\bdts\b/i.test(title)) audioTags.push('DTS');
  if (/\b(?:eac3|ddp|dd\+)\b/i.test(title)) audioTags.push('Dolby Digital+');
  else if (/\b(?:ac3|dd)\b/i.test(title)) audioTags.push('Dolby Digital');
  if (/\baac\b/i.test(title)) audioTags.push('AAC');
  if (/\bflac\b/i.test(title)) audioTags.push('FLAC');
  if (/\bmp3\b/i.test(title)) audioTags.push('MP3');

  const languages: string[] = [];
  if (/\b(?:pt[ ._-]?br|ptbr|portuguese|brazilian|dublad\w*)\b/i.test(title)) languages.push('🇧🇷 PT-BR');
  if (/\b(?:dual|multi)[ ._-]?audio\b/i.test(title)) languages.push('Dual Audio');
  if (/\b(?:eng|english)\b/i.test(title)) languages.push('🇺🇸 English');
  if (/\b(?:esp|spanish)\b/i.test(title)) languages.push('🇪🇸 Spanish');
  if (/\b(?:jpn|japanese)\b/i.test(title)) languages.push('🇯🇵 Japanese');

  const subtitles: string[] = [];
  if (/\b(?:legendad\w*|subbed|subs|srt)\b/i.test(title)) subtitles.push('Legendado');
  if (/\b(?:hardsub|hardcoded)\b/i.test(title)) subtitles.push('Hardcoded');
  if (/\bpgs\b/i.test(title)) subtitles.push('PGS');

  const episodeMatches = Array.from(title.matchAll(/\b(?:s\d{1,2})?e(\d{1,3})\b/gi), match => `E${match[1]}`);
  const seasonMatch = title.match(/\bs(\d{1,2})(?:e\d{1,3})?\b/i)
    || title.match(/\b(?:season|temporada)\s*(\d{1,2})\b/i);
  const editionMatch = title.match(/\b(extended(?:[ ._-]?edition)?|director'?s[ ._-]?cut|theatrical|unrated|remastered)\b/i);

  return {
    resolution: getStreamResolution(title),
    year: title.match(/\b(?:19|20)\d{2}\b/)?.[0],
    season: seasonMatch ? `S${(seasonMatch[1] || seasonMatch[2]).padStart(2, '0')}` : undefined,
    episodes: Array.from(new Set(episodeMatches)),
    source: getMatches(title, sourcePatterns)[0],
    visualTags,
    encode: /\b(?:av1)\b/i.test(title)
      ? 'AV1'
      : /\b(?:x265|h\.?265|hevc)\b/i.test(title)
        ? 'HEVC / x265'
        : /\b(?:x264|h\.?264|avc)\b/i.test(title)
          ? 'AVC / x264'
          : /\bxvid\b/i.test(title)
            ? 'XviD'
            : undefined,
    audioTags,
    audioChannels: decodedTitle.match(/\b(7\.1|5\.1|2\.0)\b/)?.[1],
    languages,
    subtitles,
    edition: editionMatch?.[1],
  };
}
