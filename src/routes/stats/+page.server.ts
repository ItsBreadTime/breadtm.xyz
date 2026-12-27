import {
	fetchCurrent,
	fetchKindRepeats,
	fetchLogs,
	fetchStats,
	genreRows,
	isTimeout,
	kindMix,
	monthCountsMap,
	parseCursor,
	parseKind,
	parsePreset,
	presetRange,
	timePresets
} from '$lib/stats/newsspeak';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, fetch, setHeaders }) => {
	const now = new Date();
	const presets = timePresets(now);
	const kind = parseKind(url.searchParams.get('kind'));
	const preset = parsePreset(url.searchParams.get('t'), now);
	const cursor = parseCursor(url.searchParams.get('cursor'));
	const { from, to } = presetRange(preset, now);
	const filters = { kind, from, to };
	try {
		const [stats, currentResult, diary, kindRepeats] = await Promise.all([
			fetchStats(fetch, filters),
			// Secondary spotlight card: degrade to empty instead of taking down the
			// entire ledger, and skip edge caching when degraded.
			fetchCurrent(fetch).catch((error) => {
				console.error('Stats current media failed to load:', error);
				return null;
			}),
			fetchLogs(fetch, filters, cursor),
			// The repeat split is a garnish on the headline bar: if it fails the
			// kinds still render, unsplit, and the page stays up.
			fetchKindRepeats(fetch, filters).catch((error) => {
				console.error('Stats kind repeats failed to load:', error);
				return null;
			})
		]);
		const repeats = kind === 'all' ? kindRepeats : { [kind]: stats.summary.repeats };
		const degraded = currentResult === null;
		// Only a complete ledger is edge-cached; a partial failure must not outlive the blip.
		setHeaders({
			'cache-control': degraded ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=3600'
		});
		return {
			kind,
			preset,
			presets,
			cursor,
			summary: stats.summary,
			creds: stats.creds,
			mix: kindMix(stats.summary.by_kind, repeats),
			monthCounts: monthCountsMap(stats.months),
			genres: genreRows(stats, 6),
			current: currentResult ?? [],
			diary: diary.entries,
			next: diary.next,
			error: null as string | null
		};
	} catch (error) {
		// The reason goes to the logs; readers get a plain message.
		console.error('Stats ledger failed to load:', error);
		setHeaders({ 'cache-control': 'no-store' });
		return {
			kind,
			preset,
			presets,
			cursor,
			summary: null,
			creds: null,
			mix: [],
			monthCounts: {} as Record<string, number>,
			genres: [],
			current: [],
			diary: [],
			next: null,
			error: isTimeout(error)
				? 'NewsSpeak took too long to answer, so the stats couldn’t load. It’s usually a short hiccup. Try again in a minute.'
				: 'NewsSpeak didn’t answer, so the stats couldn’t load. Try again in a bit.'
		};
	}
};
