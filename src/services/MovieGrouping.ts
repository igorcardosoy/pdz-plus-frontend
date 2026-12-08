import type { Movie } from './MovieService';
import { decodeHtmlEntities, getStreamResolution } from './StreamMetadata';

const releaseMetadataPattern =
  /\b(?:(?:4320|2160|1440|1080|720|576|480|360|240|144)p|4k|web[ ._-]?(?:dl|rip)|blu[ ._-]?ray|bd?rip|brrip|hdtv|dvdrip|remux|hdrip|hdcam|hdts|hdtc|cam|telesync|telecine|screener|dvdscr|workprint|x26[45]|h\.?26[45]|hevc|av1|dublad\w*|legendad\w*|dubbed|subbed|dual(?:[ ._-]?audio)?|multi[ ._-]?audio|pt[ ._-]?br)\b/i;

const ignoredTitleWords = new Set([
  'a', 'as', 'ao', 'aos', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'filme', 'film', 'movie', 'o', 'of', 'os', 'para', 'the', 'um', 'uma',
  'audio', 'br', 'dub', 'dublado', 'dublada', 'dublados', 'dubladas', 'dual', 'eng', 'english',
  'legendado', 'legendada', 'legendados', 'legendadas', 'multi', 'pt', 'ptbr', 'sub', 'legend',
  '3d', '4k', 'hd', 'fhd', 'uhd', 'x264', 'x265', 'h264', 'h265', 'hevc', 'xvid', 'aac', 'dts',
]);

const collectionPattern = /\b(?:trilogia|trilogy|colecao|collection|boxset|bundle|pack)\b/i;
const episodePattern = /\b(?:s\d{1,2}e\d{1,3}|s\d{1,2}|season\s*\d+|temporada\s*\d+|t\d{1,2})\b/i;

export interface MovieResultGroup {
  key: string;
  title: string;
  results: Movie[];
  highestQuality?: string;
  qualityRank: number;
}

interface ParsedTitle {
  title: string;
  tokens: Set<string>;
  year?: string;
  episode?: string;
  isCollection: boolean;
}

interface GroupCandidate extends MovieResultGroup {
  titleCounts: Map<string, number>;
  titleVariants: Map<string, Set<string>>;
  queryTokens: Set<string>;
  year?: string;
  episode?: string;
  isCollection: boolean;
}

function getMovieTitle(rawTitle: string): string {
  const decodedTitle = decodeHtmlEntities(rawTitle);
  const marker = releaseMetadataPattern.exec(decodedTitle);
  const titleCore = marker ? decodedTitle.slice(0, marker.index) : decodedTitle;
  const cleanedTitle = titleCore
    .replace(/[._]+/g, ' ')
    .replace(/[\[\](){}]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[\s-]+$/, '')
    .trim();

  return cleanedTitle || decodedTitle.trim();
}

function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseTitle(rawTitle: string): ParsedTitle {
  const title = getMovieTitle(rawTitle);
  const normalizedTitle = normalizeTitle(title);
  const tokens = new Set(
    normalizedTitle
      .split(' ')
      .filter(
        token =>
          token &&
          !ignoredTitleWords.has(token) &&
          !/^(?:19|20)\d{2}$/.test(token)
      )
  );

  return {
    title,
    tokens,
    year: title.match(/\b(?:19|20)\d{2}\b/)?.[0],
    episode: normalizedTitle.match(episodePattern)?.[0],
    isCollection: collectionPattern.test(normalizedTitle),
  };
}

function getTokenKey(tokens: Set<string>): string {
  return Array.from(tokens).sort().join(' ');
}

function addTitleVariant(group: GroupCandidate, title: ParsedTitle): void {
  const tokenKey = getTokenKey(title.tokens);
  if (tokenKey) group.titleVariants.set(tokenKey, title.tokens);
}

function updateGroupTitle(group: GroupCandidate): void {
  let bestTitle = group.title;
  let bestScore = -1;
  let bestCount = -1;

  for (const [title, count] of group.titleCounts) {
    const tokens = parseTitle(title).tokens;
    const matchingTokens = Array.from(group.queryTokens).filter(token => tokens.has(token)).length;
    const score = group.queryTokens.size > 0 ? matchingTokens / group.queryTokens.size : 0;

    if (score > bestScore || (score === bestScore && count > bestCount) || (score === bestScore && count === bestCount && title.length < bestTitle.length)) {
      bestTitle = title;
      bestScore = score;
      bestCount = count;
    }
  }

  group.title = bestTitle;
}

function addMovie(group: GroupCandidate, movie: Movie, parsedTitles: ParsedTitle[]): void {
  group.results.push(movie);

  const title = parsedTitles[0]?.title || movie.Title;
  const titleCount = (group.titleCounts.get(title) || 0) + 1;
  group.titleCounts.set(title, titleCount);

  for (const parsedTitle of parsedTitles) {
    addTitleVariant(group, parsedTitle);
    if (parsedTitle.title !== title) {
      group.titleCounts.set(parsedTitle.title, (group.titleCounts.get(parsedTitle.title) || 0) + 1);
    }
  }
  updateGroupTitle(group);

  const qualityInfo = getStreamResolution(movie.Title);

  if (qualityInfo.rank > group.qualityRank) {
    group.highestQuality = qualityInfo.label;
    group.qualityRank = qualityInfo.rank;
  }
}

function titlesAreSimilar(first: Set<string>, second: Set<string>, queryTokens: Set<string>): boolean {
  if (getTokenKey(first) === getTokenKey(second)) return true;

  const sharedQueryTokens =
    queryTokens.size <= 2 && Array.from(queryTokens).every(token => first.has(token) && second.has(token))
      ? queryTokens
      : new Set<string>();
  const firstSpecificTokens = new Set(Array.from(first).filter(token => !sharedQueryTokens.has(token)));
  const secondSpecificTokens = new Set(Array.from(second).filter(token => !sharedQueryTokens.has(token)));
  if (firstSpecificTokens.size === 0 || secondSpecificTokens.size === 0) return false;

  const firstNumbers = Array.from(firstSpecificTokens).filter(token => /^\d+$/.test(token)).sort();
  const secondNumbers = Array.from(secondSpecificTokens).filter(token => /^\d+$/.test(token)).sort();
  if (firstNumbers.join(' ') !== secondNumbers.join(' ')) return false;

  const smallerSize = Math.min(firstSpecificTokens.size, secondSpecificTokens.size);
  if (smallerSize < 2) return getTokenKey(firstSpecificTokens) === getTokenKey(secondSpecificTokens);

  let sharedTokens = 0;
  for (const token of firstSpecificTokens) {
    if (secondSpecificTokens.has(token)) sharedTokens++;
  }

  return sharedTokens / smallerSize >= 0.8;
}

function sharesTitle(candidate: GroupCandidate, group: GroupCandidate): boolean {
  for (const candidateTokens of candidate.titleVariants.values()) {
    for (const groupTokens of group.titleVariants.values()) {
      if (titlesAreSimilar(candidateTokens, groupTokens, candidate.queryTokens)) return true;
    }
  }

  return false;
}

function canMerge(candidate: GroupCandidate, group: GroupCandidate, allowMissingYear = false): boolean {
  if (candidate.isCollection !== group.isCollection || candidate.episode !== group.episode) return false;
  if (candidate.year && group.year && candidate.year !== group.year) return false;
  if (!allowMissingYear && Boolean(candidate.year) !== Boolean(group.year)) return false;

  return sharesTitle(candidate, group);
}

function mergeGroups(target: GroupCandidate, source: GroupCandidate): void {
  target.results.push(...source.results);
  for (const [title, count] of source.titleCounts) {
    target.titleCounts.set(title, (target.titleCounts.get(title) || 0) + count);
  }
  updateGroupTitle(target);
  for (const [key, tokens] of source.titleVariants) target.titleVariants.set(key, tokens);
  if (source.qualityRank > target.qualityRank) {
    target.highestQuality = source.highestQuality;
    target.qualityRank = source.qualityRank;
  }
}

function createGroup(movie: Movie, parsedTitles: ParsedTitle[], queryTokens: Set<string>): GroupCandidate {
  const primaryTitle = parsedTitles[0]?.title || movie.Title;
  const primaryTokens = parsedTitles.find(title => title.tokens.size > 0)?.tokens || new Set<string>();
  const year = parsedTitles.find(title => title.year)?.year;
  const episode = parsedTitles.find(title => title.episode)?.episode;
  const isCollection = parsedTitles.some(title => title.isCollection);
  const key = `${year || 'unknown'}:${episode || ''}:${isCollection ? 'collection' : 'title'}:${getTokenKey(primaryTokens)}`;
  const group: GroupCandidate = {
    key,
    title: primaryTitle,
    results: [],
    qualityRank: 0,
    titleCounts: new Map(),
    titleVariants: new Map(),
    queryTokens,
    year,
    episode,
    isCollection,
  };

  addMovie(group, movie, parsedTitles);
  return group;
}

export function groupMovies(results: Movie[], query = ''): MovieResultGroup[] {
  const groups: GroupCandidate[] = [];
  const queryTokens = new Set(
    normalizeTitle(query)
      .split(' ')
      .filter(token => token && !ignoredTitleWords.has(token) && !/^(?:19|20)\d{2}$/.test(token))
  );

  for (const movie of results) {
    const rawTitles = [movie.Title, ...(movie.Titles || [])].filter(Boolean);
    const parsedTitles = Array.from(new Set(rawTitles)).map(parseTitle);
    const candidate = createGroup(movie, parsedTitles, queryTokens);
    const matchingGroup = groups.find(group => canMerge(candidate, group));

    if (matchingGroup) {
      addMovie(matchingGroup, movie, parsedTitles);
      for (const [key, tokens] of candidate.titleVariants) matchingGroup.titleVariants.set(key, tokens);
    } else {
      groups.push(candidate);
    }
  }

  const unknownYearGroups = groups.filter(group => !group.year);
  for (const unknownGroup of unknownYearGroups) {
    if (!groups.includes(unknownGroup)) continue;

    const matches = groups.filter(group => group.year && canMerge(unknownGroup, group, true));
    const matchingYears = new Set(matches.map(group => group.year));

    if (matchingYears.size !== 1 || matches.length === 0) continue;

    const target = matches[0];
    for (const match of matches.slice(1)) {
      mergeGroups(target, match);
      groups.splice(groups.indexOf(match), 1);
    }
    mergeGroups(target, unknownGroup);
    groups.splice(groups.indexOf(unknownGroup), 1);
  }

  return groups;
}
