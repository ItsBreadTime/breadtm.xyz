// NewsSpeak public read-only API client (OpenAPI v1.1.0).
// The ledger is Bread™'s own, so every request is scoped to that profile.

import { ORIGIN } from '../publishing/breadmoji/constants.ts';

export const PROFILE_ID = 'p_e5fb9ec85b1c28f6e63c07ce';
export const API_BASE = `${ORIGIN}/api/v1`;

export type MediaKind = 'movie' | 'book' | 'show';
export type KindFilter = MediaKind | 'all';
export type ConsumedPrecision = 'exact' | 'month' | 'year' | 'unknown';

export interface RankedCount {
	label: string;
	count: number;
}

export interface StatsSummary {
	logs: number;
	unique_items: number;
	unique_shows: number;
	episode_logs: number;
	by_kind: Record<string, number>;
	repeats_by_kind?: Partial<Record<MediaKind, number>>;
	watch_repeat_ratio: { first: number; repeat: number };
	repeats: number;
	rated_logs: number;
	average_rating: number | null;
	current: number;
}

/** Canonical genre tally: completed logs split first/repeat, plus lifetime in-progress media. */
export interface GenreCount extends RankedCount {
	first: number;
	rewatch: number;
	in_progress: number;
	total: number;
}

export interface MediaStats {
	summary: StatsSummary;
	creds: { earned: number; spent: number; balance: number; transactions: number };
	ratings: RankedCount[];
	/** Largest total first. */
	genres: GenreCount[];
	genres_by_kind: Record<MediaKind, GenreCount[]>;
	/** Newest first, with empty months inside the range included at zero. */
	months: RankedCount[];
	most_consumed: { item_id: string; title: string; count: number }[];
}

export interface ArtworkVariant {
	width: number | null;
	height: number | null;
	avif: string | null;
	jpeg: string | null;
}

export interface MediaArtwork {
	width: number | null;
	height: number | null;
	color?: string | null;
	lqip?: string | null;
	variants?: {
		sm?: ArtworkVariant | null;
		md?: ArtworkVariant | null;
		orig?: ArtworkVariant | null;
	} | null;
}

export interface ResolvedArtwork {
	/** Default image URL, preferring AVIF. */
	src: string;
	/** Full-resolution URL for links and lightbox, preferring AVIF. */
	full: string;
	/** Responsive AVIF srcset when sized variants are available. */
	avifSrcset: string | null;
	/** Responsive fallback (JPEG) srcset when sized variants are available. */
	fallbackSrcset: string | null;
	/** Fallback image URL when AVIF is not supported. */
	fallback: string;
	/** Optional dominant color hex/CSS value from upstream artwork metadata. */
	color?: string | null;
	/** Optional tiny inline LQIP data URI from upstream artwork metadata. */
	lqip?: string | null;
}

function buildSrcset(entries: (ArtworkVariant | null | undefined)[], format: 'avif' | 'jpeg'): string | null {
	const seen = new Set<string>();
	const candidates: string[] = [];
	for (const entry of entries) {
		const url = entry?.[format];
		if (!url || seen.has(url)) continue;
		seen.add(url);
		if (typeof entry.width === 'number' && entry.width > 0) {
			candidates.push(`${url} ${entry.width}w`);
		}
	}
	return candidates.length > 0 ? candidates.join(', ') : null;
}

/** Prefer NewsSpeak's AVIF artwork variants, falling back cleanly to JPEG / legacy URLs. */
export function resolveArtwork(item: {
	poster_url: string | null;
	cover_url: string | null;
	artwork?: MediaArtwork | null;
}): ResolvedArtwork | null {
	const variants = item.artwork?.variants;
	const sm = variants?.sm ?? null;
	const md = variants?.md ?? null;
	const orig = variants?.orig ?? null;
	const legacy = item.poster_url ?? item.cover_url;
	const ordered = [sm, md, orig];
	const full = orig?.avif ?? md?.avif ?? sm?.avif ?? orig?.jpeg ?? md?.jpeg ?? sm?.jpeg ?? legacy;
	if (!full) return null;
	const fallback = md?.jpeg ?? orig?.jpeg ?? sm?.jpeg ?? legacy ?? full;
	const src = md?.avif ?? orig?.avif ?? sm?.avif ?? fallback;
	return {
		src,
		full,
		avifSrcset: buildSrcset(ordered, 'avif'),
		fallbackSrcset: buildSrcset(ordered, 'jpeg'),
		fallback,
		...(item.artwork?.color ? { color: item.artwork.color } : {}),
		...(item.artwork?.lqip ? { lqip: item.artwork.lqip } : {})
	};
}

export interface MediaLog {
	id: string;
	item_id: string | null;
	kind: MediaKind;
	title: string;
	year: number | null;
	author: string | null;
	director?: string | null;
	season_number: number | null;
	rating: number | null;
	tags: string[];
	genres?: string[];
	rewatch: boolean;
	rewatch_number?: number;
	dnf?: boolean;
	poster_url: string | null;
	cover_url: string | null;
	artwork?: MediaArtwork | null;
	logged_at?: string | null;
	consumed_at: string | null;
	consumed_precision?: ConsumedPrecision;
	time_unknown?: boolean;
	consumed_display?: string | null;
	consumed_year?: number | null;
	creds_delta: number;
	source_url: string | null;
}

export interface CurrentMedia {
	id: string;
	item_id: string | null;
	kind: 'book' | 'show';
	title: string;
	author: string | null;
	year: number | null;
	season_number: number | null;
	started_at: string;
	poster_url: string | null;
	cover_url: string | null;
	artwork?: MediaArtwork | null;
	pages: number | null;
	genres: string[];
	progress: { logged: number; total: number; percent: number | null } | null;
}

export interface LogsPage {
	entries: MediaLog[];
	next: string | null;
	/** Entries in the whole filtered slice, across every page. */
	total: number;
}

// ---------------------------------------------------------------- filters

export const KIND_OPTIONS: { value: KindFilter; label: string }[] = [
	{ value: 'all', label: 'All' },
	{ value: 'movie', label: 'Movies' },
	{ value: 'book', label: 'Books' },
	{ value: 'show', label: 'Shows' }
];

// NewsSpeak's own media palette (mediaStatsService MEDIA_COLORS plus the
// repeat-stripe shades), shared by every stats chart so kinds read the same
// as the Discord card and the app.
export const KIND_META = [
	{ key: 'movie', label: 'Movies', fill: '#6ea8fe', stripe: '#315d99' },
	{ key: 'show', label: 'Show seasons', fill: '#f2b84b', stripe: '#8a641c' },
	{ key: 'book', label: 'Books', fill: '#5fd0a5', stripe: '#276c56' }
] as const;

// Data starts 2024-06; '12m' is a rolling window.
export const START_YEAR = 2024;
export type TimePreset = 'all' | '12m' | `${number}`;

/** Available time presets, including every calendar year from START_YEAR through `now` (newest first). */
export function timePresets(now: Date = new Date()): TimePreset[] {
	const currentYear = Math.max(START_YEAR, now.getUTCFullYear());
	const years: TimePreset[] = [];
	for (let year = currentYear; year >= START_YEAR; year--) years.push(`${year}`);
	return ['all', '12m', ...years];
}

export function parseKind(value: string | null): KindFilter {
	return value === 'movie' || value === 'book' || value === 'show' ? value : 'all';
}

export function parsePreset(value: string | null, now: Date = new Date()): TimePreset {
	if (!value) return 'all';
	return timePresets(now).includes(value as TimePreset) ? (value as TimePreset) : 'all';
}

export function presetLabel(preset: TimePreset): string {
	return preset === 'all' ? 'All time' : preset === '12m' ? 'Last 12 months' : preset;
}

const RANGE_BUCKET_MS = 5 * 60 * 1000;

/**
 * Resolves a time preset to UTC bounds.
 * Rolling and in-progress year bounds are floored to 5-minute UTC buckets
 * (matching the edge cache TTL) so paginated requests stay on a stable window
 * and don't bust upstream caches on every millisecond.
 */
export function presetRange(preset: TimePreset, now: Date = new Date()): { from: string | null; to: string | null } {
	if (preset === 'all') return { from: null, to: null };
	const stableNow = new Date(Math.floor(now.getTime() / RANGE_BUCKET_MS) * RANGE_BUCKET_MS);
	if (preset === '12m') {
		const from = new Date(stableNow);
		from.setUTCFullYear(from.getUTCFullYear() - 1);
		return { from: from.toISOString(), to: stableNow.toISOString() };
	}
	const end = new Date(`${preset}-12-31T23:59:59.999Z`);
	return { from: `${preset}-01-01T00:00:00.000Z`, to: (end < stableNow ? end : stableNow).toISOString() };
}

export function parseCursor(value: string | null): string | null {
	return value && /^[A-Za-z0-9_-]{1,512}$/.test(value) ? value : null;
}

export function statsHref(kind: KindFilter, preset: TimePreset, cursor: string | null = null): string {
	const params = new URLSearchParams();
	if (kind !== 'all') params.set('kind', kind);
	if (preset !== 'all') params.set('t', preset);
	if (cursor) params.set('cursor', cursor);
	return `/stats${params.size ? `?${params}` : ''}`;
}

// ------------------------------------------------------------- formatting

// Ratings are half-star steps from 0.5 to 5.
export function ratingStars(rating: number | null): string {
	if (rating === null) return '';
	const full = Math.floor(rating);
	return '★'.repeat(full) + (rating - full >= 0.5 ? '½' : '');
}

export function credsLabel(delta: number): string {
	return delta > 0 ? `+${delta}c` : `${delta}c`;
}

// ------------------------------------------------------------ fuzzy times

type TimeFields = Pick<MediaLog, 'consumed_at' | 'consumed_precision' | 'time_unknown' | 'consumed_display' | 'consumed_year'>;

const FMT_MONTH_SHORT = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short' });
const FMT_MONTH_LONG = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long' });
const FMT_DAY_MONTH = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const FMT_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' });
const FMT_FULL_DATE = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

/** Resolves a log's effective time precision under OpenAPI v1.1.0. */
export function entryPrecision(entry: Pick<MediaLog, 'consumed_at' | 'consumed_precision' | 'time_unknown'>): ConsumedPrecision {
	if (entry.time_unknown || !entry.consumed_at || entry.consumed_precision === 'unknown') return 'unknown';
	if (entry.consumed_precision === 'year' || entry.consumed_precision === 'month' || entry.consumed_precision === 'exact') {
		return entry.consumed_precision;
	}
	return 'exact';
}

function extractYear(entry: TimeFields): string {
	if (typeof entry.consumed_year === 'number' && Number.isInteger(entry.consumed_year)) {
		return String(entry.consumed_year);
	}
	const fromDisplay = entry.consumed_display?.match(/\b\d{4}\b/)?.[0];
	if (fromDisplay) return fromDisplay;
	if (entry.consumed_at) return entry.consumed_at.slice(0, 4);
	return '';
}

export type DiaryGroupMeta =
	| { kind: 'month'; key: string; monthKey: string; monthShort: string; monthLong: string; year: string }
	| { kind: 'year'; key: string; year: string }
	| { kind: 'unknown'; key: string };

/** Stable group key for diary divider tiles, keeping fuzzy year/unknown entries out of month buckets. */
export function diaryGroupKey(entry: TimeFields): string {
	const precision = entryPrecision(entry);
	if (precision === 'unknown') return 'unknown';
	if (precision === 'year') {
		const year = extractYear(entry);
		return year ? `year:${year}` : 'unknown';
	}
	return `month:${entry.consumed_at!.slice(0, 7)}`;
}

/** Display metadata for the inline diary divider tile starting a group. */
export function diaryGroupMeta(entry: TimeFields): DiaryGroupMeta {
	const precision = entryPrecision(entry);
	if (precision === 'unknown') return { kind: 'unknown', key: 'unknown' };
	if (precision === 'year') {
		const year = extractYear(entry);
		return year ? { kind: 'year', key: `year:${year}`, year } : { kind: 'unknown', key: 'unknown' };
	}
	const iso = entry.consumed_at!;
	const date = new Date(iso);
	const mKey = iso.slice(0, 7);
	return {
		kind: 'month',
		key: `month:${mKey}`,
		monthKey: mKey,
		monthShort: FMT_MONTH_SHORT.format(date),
		monthLong: FMT_MONTH_LONG.format(date),
		year: mKey.slice(0, 4)
	};
}

/**
 * Compact date shown on a diary card. Exact entries show day + month; year-only
 * entries show the year; month-only and unknown entries omit fabricated days.
 */
export function diaryCardDate(entry: TimeFields): string | null {
	const precision = entryPrecision(entry);
	if (precision === 'exact') return FMT_DAY_MONTH.format(new Date(entry.consumed_at!));
	if (precision === 'year') return extractYear(entry) || null;
	return null;
}

/** Full human-readable date for tooltips and screen-reader copy. */
export function diaryFullDate(entry: TimeFields): string {
	const precision = entryPrecision(entry);
	if (precision === 'unknown') return 'Date unknown';
	if (precision === 'year') {
		const year = extractYear(entry);
		return year ? `Sometime in ${year}` : 'Date unknown';
	}
	if (precision === 'month') {
		return entry.consumed_display || FMT_MONTH_YEAR.format(new Date(entry.consumed_at!));
	}
	return FMT_FULL_DATE.format(new Date(entry.consumed_at!));
}

export interface DiaryRepeatBadge {
	rewatch: boolean;
	spent: string | null;
	label: string;
}

/**
 * Diary cards hide gained creds (+5c/+10c) and bundle spent creds (-30c) with
 * the rewatch/reread badge when present.
 */
export function diaryRepeatBadge(
	entry: Pick<MediaLog, 'rewatch' | 'creds_delta' | 'kind'>
): DiaryRepeatBadge | null {
	const spent = entry.creds_delta < 0 ? credsLabel(entry.creds_delta) : null;
	if (!entry.rewatch && !spent) return null;
	const repeatWord = entry.kind === 'book' ? 'Reread' : 'Rewatch';
	const parts: string[] = [];
	if (entry.rewatch) parts.push(repeatWord);
	if (spent) parts.push(`${entry.creds_delta} creds`);
	return { rewatch: entry.rewatch, spent, label: parts.join(', ') };
}

// ---------------------------------------------------------- normalization

export interface GenreKindSplit {
	first: number;
	repeats: number;
	progress: number;
}

export interface GenreRow {
	label: string;
	/** Logs, rewatches and in-progress units — the bar's length. */
	total: number;
	kinds: Record<MediaKind, GenreKindSplit>;
}

// Top genres with each kind's first/repeat/in-progress split, read straight
// from the endpoint's canonical tallies.
export function genreRows(stats: Pick<MediaStats, 'genres' | 'genres_by_kind'>, top = 6): GenreRow[] {
	const split = (kind: MediaKind, label: string): GenreKindSplit => {
		const row = stats.genres_by_kind[kind]?.find((genre) => genre.label === label);
		return { first: row?.first ?? 0, repeats: row?.rewatch ?? 0, progress: row?.in_progress ?? 0 };
	};
	return stats.genres.slice(0, top).map((genre) => ({
		label: genre.label,
		total: genre.total,
		kinds: { movie: split('movie', genre.label), show: split('show', genre.label), book: split('book', genre.label) }
	}));
}

export interface KindMixRow {
	key: MediaKind;
	label: string;
	fill: string;
	stripe: string;
	first: number;
	repeats: number;
	total: number;
}

// The headline bar's kind split: each kind's logs divided into first-time and
// repeat units. `repeats` comes from per-kind stats calls; without it the
// kinds still show, just unsplit.
export function kindMix(byKind: Record<string, number>, repeats: Partial<Record<MediaKind, number>> | null): KindMixRow[] {
	return KIND_META.map((meta) => {
		const total = byKind[meta.key] ?? 0;
		const repeat = Math.min(total, Math.max(0, repeats?.[meta.key] ?? 0));
		return { key: meta.key, label: meta.label, fill: meta.fill, stripe: meta.stripe, first: total - repeat, repeats: repeat, total };
	}).filter((row) => row.total > 0);
}

/** Lookup map of YYYY-MM month key to entry count for diary period tiles. */
export function monthCountsMap(rows: RankedCount[]): Record<string, number> {
	return Object.fromEntries(rows.map((row) => [row.label, row.count]));
}

// ------------------------------------------------------------------ http

type Fetcher = typeof fetch;

/** NewsSpeak can stall; past this a request gives up so readers get an error, not a hang. */
const TIMEOUT_MS = 10_000;
const FRESH_MS = 30_000;
const STALE_MS = 120_000;
const CACHE_CAP = 100;

interface StatsCacheEntry {
	payload: Record<string, unknown>;
	freshUntil: number;
	staleUntil: number;
}

const statsCache = new Map<string, StatsCacheEntry>();
const statsInflight = new Map<string, Promise<Record<string, unknown>>>();

/** Test hook: clear cached stats responses. */
export function clearStatsCache() {
	statsCache.clear();
}

/** True when a NewsSpeak request was cut off by TIMEOUT_MS rather than refused. */
export function isTimeout(error: unknown): boolean {
	return error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function apiGet(fetcher: Fetcher, path: string, params: Record<string, string | null>): Promise<Record<string, unknown>> {
	const url = new URL(`${API_BASE}${path}`);
	for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
	const key = url.href;
	// Only use the in-memory cache for the default global fetch so unit tests with custom fetchers stay isolated.
	const useCache = fetcher === fetch;
	if (useCache) {
		const hit = statsCache.get(key);
		if (hit && Date.now() < hit.freshUntil) return hit.payload;
		const pending = statsInflight.get(key);
		if (pending) return pending;
	}
	const request = (async () => {
		try {
			const response = await fetcher(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
			if (!response.ok) throw new Error(`NewsSpeak ${path} answered ${response.status}`);
			const payload: unknown = await response.json();
			if (!isRecord(payload)) throw new Error(`NewsSpeak ${path} returned an invalid payload`);
			if (useCache) {
				if (statsCache.size >= CACHE_CAP) statsCache.delete(statsCache.keys().next().value!);
				const now = Date.now();
				statsCache.set(key, { payload, freshUntil: now + FRESH_MS, staleUntil: now + FRESH_MS + STALE_MS });
			}
			return payload;
		} catch (error) {
			if (useCache) {
				const stale = statsCache.get(key);
				if (stale && Date.now() < stale.staleUntil) return stale.payload;
			}
			throw error;
		}
	})();
	if (!useCache) return request;
	statsInflight.set(key, request);
	try {
		return await request;
	} finally {
		statsInflight.delete(key);
	}
}

export interface DiaryFilters {
	kind: KindFilter;
	from: string | null;
	to: string | null;
}

export async function fetchStats(fetcher: Fetcher, filters: DiaryFilters): Promise<MediaStats> {
	const envelope = await apiGet(fetcher, '/media/stats', {
		profile: PROFILE_ID,
		kind: filters.kind === 'all' ? null : filters.kind,
		from: filters.from,
		to: filters.to
	});
	const data = envelope.data;
	if (!isRecord(data) || !isRecord(data.summary) || !isRecord(data.creds) || !Array.isArray(data.genres) || !Array.isArray(data.months)) {
		throw new Error('NewsSpeak /media/stats returned an unexpected shape');
	}
	return data as unknown as MediaStats;
}

// The summary only totals repeats, so the kind split asks each kind's own
// summary, in parallel with the main call. A single-kind slice needs none:
// its summary's repeats are already that kind's. Uses allSettled so one
// failed kind doesn't discard repeat counts for the others.
export async function fetchKindRepeats(
	fetcher: Fetcher,
	filters: DiaryFilters
): Promise<Partial<Record<MediaKind, number>> | null> {
	if (filters.kind !== 'all') return null;
	const settled = await Promise.allSettled(
		KIND_META.map(async (meta) => [meta.key, (await fetchStats(fetcher, { ...filters, kind: meta.key })).summary.repeats] as const)
	);
	const repeats: Partial<Record<MediaKind, number>> = {};
	let anySucceeded = false;
	for (const [index, result] of settled.entries()) {
		if (result.status === 'fulfilled') {
			repeats[result.value[0]] = result.value[1];
			anySucceeded = true;
		} else {
			console.error(`Stats repeats for ${KIND_META[index].key} failed to load:`, result.reason);
		}
	}
	return anySucceeded ? repeats : null;
}

export async function fetchCurrent(fetcher: Fetcher): Promise<CurrentMedia[]> {
	const envelope = await apiGet(fetcher, '/media/current', {
		profile: PROFILE_ID,
		limit: '25'
	});
	if (!Array.isArray(envelope.data)) {
		throw new Error('NewsSpeak /media/current returned an unexpected shape');
	}
	return envelope.data as CurrentMedia[];
}

export const DIARY_PAGE_SIZE = 25;

export async function fetchLogs(
	fetcher: Fetcher,
	filters: DiaryFilters,
	cursor: string | null,
	limit = DIARY_PAGE_SIZE
): Promise<LogsPage> {
	const envelope = await apiGet(fetcher, '/media/logs', {
		profile: PROFILE_ID,
		kind: filters.kind === 'all' ? null : filters.kind,
		from: filters.from,
		to: filters.to,
		cursor,
		limit: String(limit),
		summary: 'true'
	});
	if (!Array.isArray(envelope.data) || !isRecord(envelope.pagination)) {
		throw new Error('NewsSpeak /media/logs returned an unexpected shape');
	}
	const entries = envelope.data as MediaLog[];
	const next = typeof envelope.pagination.next_cursor === 'string' ? envelope.pagination.next_cursor : null;
	const total = typeof envelope.pagination.total === 'number' ? envelope.pagination.total : entries.length;
	return { entries, next, total };
}

export interface LedgerResult {
	stats: MediaStats;
	current: CurrentMedia[];
	diary: LogsPage;
	repeats: Partial<Record<MediaKind, number>> | null;
	degraded: boolean;
}

/**
 * Fetch the full /stats ledger in a single upstream request via
 * `/media/stats?include=current,logs` (or 2 requests when paginating with a cursor).
 * Falls back cleanly to separate endpoints if an older response omits embedded fields.
 */
export async function fetchLedger(
	fetcher: Fetcher,
	filters: DiaryFilters,
	cursor: string | null
): Promise<LedgerResult> {
	const include = cursor ? 'current' : 'current,logs';
	const [envelope, cursorDiary] = await Promise.all([
		apiGet(fetcher, '/media/stats', {
			profile: PROFILE_ID,
			kind: filters.kind === 'all' ? null : filters.kind,
			from: filters.from,
			to: filters.to,
			include,
			summary: cursor ? null : 'true'
		}),
		cursor ? fetchLogs(fetcher, filters, cursor) : Promise.resolve(null)
	]);
	const data = envelope.data;
	if (!isRecord(data) || !isRecord(data.summary) || !isRecord(data.creds) || !Array.isArray(data.genres) || !Array.isArray(data.months)) {
		throw new Error('NewsSpeak /media/stats returned an unexpected shape');
	}
	const stats = data as unknown as MediaStats;

	const embeddedCurrent = Array.isArray(data.current) ? (data.current as CurrentMedia[]) : null;
	const embeddedLogs =
		!cursor && isRecord(data.logs) && Array.isArray(data.logs.data) && isRecord(data.logs.pagination)
			? {
					entries: data.logs.data as MediaLog[],
					next: typeof data.logs.pagination.next_cursor === 'string' ? data.logs.pagination.next_cursor : null,
					total:
						typeof data.logs.pagination.total === 'number'
							? data.logs.pagination.total
							: (data.logs.data as MediaLog[]).length
				}
			: null;
	const embeddedRepeats =
		filters.kind !== 'all'
			? { [filters.kind]: stats.summary.repeats }
			: isRecord(stats.summary.repeats_by_kind)
				? (stats.summary.repeats_by_kind as Partial<Record<MediaKind, number>>)
				: null;

	const [currentResult, diary, repeats] = await Promise.all([
		embeddedCurrent !== null
			? Promise.resolve(embeddedCurrent)
			: fetchCurrent(fetcher).catch((error) => {
					console.error('Stats current media failed to load:', error);
					return null;
				}),
		cursorDiary ?? (embeddedLogs ? Promise.resolve(embeddedLogs) : fetchLogs(fetcher, filters, null)),
		embeddedRepeats !== null
			? Promise.resolve(embeddedRepeats)
			: fetchKindRepeats(fetcher, filters).catch((error) => {
					console.error('Stats kind repeats failed to load:', error);
					return null;
				})
	]);

	return {
		stats,
		current: currentResult ?? [],
		diary,
		repeats,
		degraded: currentResult === null
	};
}
