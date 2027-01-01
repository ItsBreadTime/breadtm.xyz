import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	credsLabel,
	diaryCardDate,
	diaryFullDate,
	diaryGroupKey,
	diaryGroupMeta,
	diaryRepeatBadge,
	entryPrecision,
	fetchKindRepeats,
	fetchLedger,
	fetchLogs,
	genreRows,
	kindMix,
	monthCountsMap,
	parseCursor,
	parseKind,
	parsePreset,
	presetRange,
	ratingStars,
	resolveArtwork,
	statsHref,
	timePresets,
	type GenreCount
} from './newsspeak.ts';

const genre = (label: string, first: number, rewatch = 0, in_progress = 0): GenreCount => ({
	label, count: first + rewatch, first, rewatch, in_progress, total: first + rewatch + in_progress
});

test('genre rows split each canonical genre by kind from the stats endpoint', () => {
	const rows = genreRows({
		genres: [genre('Science Fiction', 7, 2, 1), genre('Horror', 1)],
		genres_by_kind: {
			movie: [genre('Science Fiction', 5, 2), genre('Horror', 1)],
			show: [],
			book: [genre('Science Fiction', 2, 0, 1)]
		}
	});
	assert.deepEqual(rows[0], {
		label: 'Science Fiction',
		total: 10,
		kinds: {
			movie: { first: 5, repeats: 2, progress: 0 },
			show: { first: 0, repeats: 0, progress: 0 },
			book: { first: 2, repeats: 0, progress: 1 }
		}
	});
	assert.deepEqual(rows[1].kinds.movie, { first: 1, repeats: 0, progress: 0 });
	assert.deepEqual(genreRows({ genres: [genre('A', 3), genre('B', 2)], genres_by_kind: { movie: [], show: [], book: [] } }, 1).map((row) => row.label), ['A']);
	assert.deepEqual(genreRows({ genres: [], genres_by_kind: { movie: [], show: [], book: [] } }), []);
});

test('month counts map indexes each month key to its count', () => {
	assert.deepEqual(
		monthCountsMap([
			{ label: '2025-03', count: 30 },
			{ label: '2025-02', count: 0 },
			{ label: '2025-01', count: 10 }
		]),
		{ '2025-03': 30, '2025-02': 0, '2025-01': 10 }
	);
	assert.deepEqual(monthCountsMap([]), {});
});

test('ratings render full and half stars', () => {
	assert.equal(ratingStars(4.5), '★★★★½');
	assert.equal(ratingStars(5), '★★★★★');
	assert.equal(ratingStars(0.5), '½');
	assert.equal(ratingStars(null), '');
});

test('creds labels carry an explicit sign only when earned', () => {
	assert.equal(credsLabel(5), '+5c');
	assert.equal(credsLabel(0), '0c');
	assert.equal(credsLabel(-10), '-10c');
});

test('filter parsing falls back to safe defaults and composes cursor hrefs', () => {
	assert.equal(parseKind('movie'), 'movie');
	assert.equal(parseKind('podcast'), 'all');
	assert.equal(parseKind(null), 'all');
	assert.equal(parsePreset('2026'), '2026');
	assert.equal(parsePreset('forever'), 'all');
	assert.equal(parseCursor('eyJ2IjoxfQ'), 'eyJ2IjoxfQ');
	assert.equal(parseCursor('bad cursor!'), null);
	assert.equal(statsHref('all', 'all'), '/stats');
	assert.equal(statsHref('movie', '2026'), '/stats?kind=movie&t=2026');
	assert.equal(statsHref('book', 'all', 'eyJ2IjoxfQ'), '/stats?kind=book&cursor=eyJ2IjoxfQ');
	assert.equal(statsHref('book', 'all', null), '/stats?kind=book');
});

test('time presets include every year from 2024 through now and resolve to stable 5-minute UTC bounds', () => {
	assert.deepEqual(timePresets(new Date('2027-02-01T00:00:00.000Z')), ['all', '12m', '2027', '2026', '2025', '2024']);
	assert.equal(parsePreset('2027', new Date('2027-02-01T00:00:00.000Z')), '2027');
	assert.equal(parsePreset('2027', new Date('2026-09-28T12:00:00.000Z')), 'all');

	const now = new Date('2026-09-28T12:03:45.678Z');
	const floored = '2026-09-28T12:00:00.000Z';
	assert.deepEqual(presetRange('all'), { from: null, to: null });
	assert.deepEqual(presetRange('2025', now), { from: '2025-01-01T00:00:00.000Z', to: '2025-12-31T23:59:59.999Z' });
	assert.deepEqual(presetRange('2026', now), { from: '2026-01-01T00:00:00.000Z', to: floored });
	const rolling = presetRange('12m', now);
	assert.equal(rolling.from, '2025-09-28T12:00:00.000Z');
	assert.equal(rolling.to, floored);
});

test('fetchKindRepeats degrades per kind when one upstream call fails and fetchLogs rejects malformed payloads', async () => {
	const mockFetch: typeof fetch = async (input) => {
		const url = new URL(input.toString());
		const kind = url.searchParams.get('kind');
		if (kind === 'book') return new Response('boom', { status: 502 });
		return Response.json({
			data: {
				summary: { repeats: kind === 'movie' ? 4 : 2 },
				creds: {},
				genres: [],
				months: []
			}
		});
	};
	assert.deepEqual(await fetchKindRepeats(mockFetch, { kind: 'all', from: null, to: null }), {
		movie: 4,
		show: 2
	});

	const badFetch: typeof fetch = async () => Response.json({ data: 'not-an-array' });
	await assert.rejects(() => fetchLogs(badFetch, { kind: 'all', from: null, to: null }, null), /unexpected shape/);
});

test('kind mix splits each kind into first-time and repeat logs', () => {
	const rows = kindMix({ movie: 80, show: 26, book: 0 }, { movie: 12, show: 40 });
	assert.deepEqual(
		rows.map(({ key, first, repeats, total }) => ({ key, first, repeats, total })),
		[
			{ key: 'movie', first: 68, repeats: 12, total: 80 },
			{ key: 'show', first: 0, repeats: 26, total: 26 }
		]
	);
	assert.equal(kindMix({ movie: 3 }, null)[0].repeats, 0);
});

test('fuzzy time precision groups and formats exact, month, year, and unknown entries safely', () => {
	const exact = { consumed_at: '2026-06-19T12:00:00.000Z', consumed_precision: 'exact' as const, time_unknown: false, consumed_display: null };
	const month = { consumed_at: '2026-07-01T00:00:00.000Z', consumed_precision: 'month' as const, time_unknown: false, consumed_display: 'Jul 2026' };
	const year = { consumed_at: '2026-01-01T00:00:00.000Z', consumed_precision: 'year' as const, time_unknown: false, consumed_display: '2026' };
	const unknown = { consumed_at: null, consumed_precision: 'unknown' as const, time_unknown: true, consumed_display: null };

	assert.equal(entryPrecision(exact), 'exact');
	assert.equal(entryPrecision(month), 'month');
	assert.equal(entryPrecision(year), 'year');
	assert.equal(entryPrecision(unknown), 'unknown');

	assert.equal(diaryGroupKey(exact), 'month:2026-06');
	assert.equal(diaryGroupKey(month), 'month:2026-07');
	assert.equal(diaryGroupKey(year), 'year:2026');
	assert.equal(diaryGroupKey(unknown), 'unknown');

	assert.deepEqual(diaryGroupMeta(exact), {
		kind: 'month',
		key: 'month:2026-06',
		monthKey: '2026-06',
		monthShort: 'Jun',
		monthLong: 'June',
		year: '2026'
	});
	assert.deepEqual(diaryGroupMeta(year), { kind: 'year', key: 'year:2026', year: '2026' });
	assert.deepEqual(diaryGroupMeta(unknown), { kind: 'unknown', key: 'unknown' });

	assert.equal(diaryCardDate(exact), '19 Jun');
	assert.equal(diaryCardDate(month), null);
	assert.equal(diaryCardDate(year), '2026');
	assert.equal(diaryCardDate(unknown), null);

	assert.equal(diaryFullDate(exact), '19 Jun 2026');
	assert.equal(diaryFullDate(month), 'Jul 2026');
	assert.equal(diaryFullDate(year), 'Sometime in 2026');
	assert.equal(diaryFullDate(unknown), 'Date unknown');
});

test('diary repeat badge hides gained creds and bundles spent creds with rewatch/reread', () => {
	assert.equal(diaryRepeatBadge({ rewatch: false, creds_delta: 10, kind: 'movie' }), null);
	assert.equal(diaryRepeatBadge({ rewatch: false, creds_delta: 0, kind: 'show' }), null);
	assert.deepEqual(diaryRepeatBadge({ rewatch: true, creds_delta: -30, kind: 'book' }), {
		rewatch: true,
		spent: '-30c',
		label: 'Reread, -30 creds'
	});
	assert.deepEqual(diaryRepeatBadge({ rewatch: true, creds_delta: 0, kind: 'movie' }), {
		rewatch: true,
		spent: null,
		label: 'Rewatch'
	});
	assert.deepEqual(diaryRepeatBadge({ rewatch: false, creds_delta: -15, kind: 'movie' }), {
		rewatch: false,
		spent: '-15c',
		label: '-15 creds'
	});
});

test('resolveArtwork prefers AVIF variants, deduplicates identical URLs, and falls back to legacy art', () => {
	assert.equal(resolveArtwork({ poster_url: null, cover_url: null }), null);
	assert.deepEqual(
		resolveArtwork({
			poster_url: 'https://media.rnews.breadtm.xyz/p/orig.jpg',
			cover_url: null
		}),
		{
			src: 'https://media.rnews.breadtm.xyz/p/orig.jpg',
			full: 'https://media.rnews.breadtm.xyz/p/orig.jpg',
			avifSrcset: null,
			fallbackSrcset: null,
			fallback: 'https://media.rnews.breadtm.xyz/p/orig.jpg'
		}
	);
	assert.deepEqual(
		resolveArtwork({
			poster_url: 'https://media.rnews.breadtm.xyz/p/orig.jpg',
			cover_url: null,
			artwork: {
				width: 500,
				height: 750,
				variants: {
					sm: { width: 240, height: 360, avif: 'https://media.rnews.breadtm.xyz/p/sm.avif', jpeg: 'https://media.rnews.breadtm.xyz/p/sm.jpg' },
					md: { width: 500, height: 750, avif: 'https://media.rnews.breadtm.xyz/p/orig.avif', jpeg: 'https://media.rnews.breadtm.xyz/p/orig.jpg' },
					orig: { width: 500, height: 750, avif: 'https://media.rnews.breadtm.xyz/p/orig.avif', jpeg: 'https://media.rnews.breadtm.xyz/p/orig.jpg' }
				}
			}
		}),
		{
			src: 'https://media.rnews.breadtm.xyz/p/orig.avif',
			full: 'https://media.rnews.breadtm.xyz/p/orig.avif',
			avifSrcset: 'https://media.rnews.breadtm.xyz/p/sm.avif 240w, https://media.rnews.breadtm.xyz/p/orig.avif 500w',
			fallbackSrcset: 'https://media.rnews.breadtm.xyz/p/sm.jpg 240w, https://media.rnews.breadtm.xyz/p/orig.jpg 500w',
			fallback: 'https://media.rnews.breadtm.xyz/p/orig.jpg'
		}
	);
});

test('fetchLedger uses a single combined /media/stats?include=current,logs call when supported', async () => {
	const calls: string[] = [];
	const mockFetch = (async (input: URL | string) => {
		calls.push(String(input));
		return new Response(
			JSON.stringify({
				data: {
					summary: {
						logs: 10,
						unique_items: 8,
						unique_shows: 1,
						episode_logs: 0,
						by_kind: { movie: 7, book: 2, show: 1 },
						repeats_by_kind: { movie: 2, book: 0, show: 0 },
						watch_repeat_ratio: { first: 8, repeat: 2 },
						repeats: 2,
						rated_logs: 8,
						average_rating: 4.5,
						current: 1
					},
					creds: { earned: 50, spent: 20, balance: 30, transactions: 10 },
					ratings: [],
					genres: [],
					genres_by_kind: { movie: [], show: [], book: [] },
					months: [{ label: '2026-12', count: 1 }],
					most_consumed: [],
					current: [
						{
							id: 'c1',
							item_id: 'b1',
							kind: 'book',
							title: 'New Frontier',
							author: 'Darwyn Cooke',
							year: 2006,
							season_number: null,
							started_at: '2026-12-18T00:00:00.000Z',
							poster_url: null,
							cover_url: null,
							pages: 416,
							genres: [],
							progress: null
						}
					],
					logs: {
						data: [
							{
								id: 'l1',
								item_id: 'm1',
								kind: 'movie',
								title: 'Moon',
								year: 2009,
								author: null,
								season_number: null,
								rating: 5,
								tags: [],
								rewatch: false,
								poster_url: null,
								cover_url: null,
								consumed_at: '2026-12-24T00:00:00.000Z',
								consumed_year: 2026,
								creds_delta: 5,
								source_url: null
							}
						],
						pagination: { limit: 25, total: 10, next_cursor: 'cur_2' }
					}
				}
			}),
			{ status: 200, headers: { 'content-type': 'application/json' } }
		);
	}) as unknown as typeof fetch;

	const result = await fetchLedger(mockFetch, { kind: 'all', from: null, to: null }, null);
	assert.equal(calls.length, 1);
	assert.match(calls[0], /\/media\/stats\?/);
	assert.match(calls[0], /include=current%2Clogs/);
	assert.match(calls[0], /summary=true/);
	assert.equal(result.current.length, 1);
	assert.equal(result.diary.entries.length, 1);
	assert.equal(result.diary.next, 'cur_2');
	assert.deepEqual(result.repeats, { movie: 2, book: 0, show: 0 });
	assert.equal(result.degraded, false);
});
