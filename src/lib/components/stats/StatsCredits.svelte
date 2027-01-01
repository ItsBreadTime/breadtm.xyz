<footer id="stats-credits" class="stats-credits" aria-label="Metadata and artwork credits">
	<div class="tmdb-row">
		<a
			class="tmdb-mark"
			href="https://www.themoviedb.org/"
			target="_blank"
			rel="noopener noreferrer"
			aria-label="The Movie Database (TMDB)"
		>
			<img src="/stats/tmdb-logo.svg" alt="TMDB" width="100" height="13" loading="lazy" decoding="async" />
		</a>
		<p>This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p>
	</div>

	<p>
		Metadata and artwork also from
		<a href="https://www.omdbapi.com/" target="_blank" rel="noopener noreferrer">OMDb</a>,
		<a href="https://www.tvmaze.com/" target="_blank" rel="noopener noreferrer">TVMaze</a>
		(<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>),
		<a href="https://hardcover.app/" target="_blank" rel="noopener noreferrer">Hardcover</a>,
		<a href="https://openlibrary.org/" target="_blank" rel="noopener noreferrer">Open Library</a>,
		<a href="https://books.google.com/" target="_blank" rel="noopener noreferrer">Google Books</a>, and
		<a href="https://www.comics.org/" target="_blank" rel="noopener noreferrer">Grand Comics Database</a>
		(<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>).
		Removal requests: <a href="/contact">Contact</a>.
	</p>
</footer>

<style>
	.stats-credits {
		display: grid;
		gap: 10px;
		margin-top: 40px;
		padding: 16px 20px;
		border: 2px solid var(--cinema-frame);
		background: var(--cinema-surface-alt);
		box-shadow: var(--site-shadow-sm);
		color: var(--muted);
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 12.5px;
		font-weight: 400;
		line-height: 1.55;
	}

	.stats-credits p {
		margin: 0;
	}

	.tmdb-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		padding-bottom: 10px;
		border-bottom: 1.5px solid var(--cinema-rule);
	}

	.tmdb-mark {
		display: inline-flex;
		align-items: center;
		flex: none;
		padding: 2px 0;
	}

	.tmdb-mark img {
		display: block;
		width: 100px;
		height: 13px;
	}

	.stats-credits a {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: var(--cinema-frame-strong);
	}

	.stats-credits a:hover {
		color: var(--cinema-emerald);
		text-decoration-color: var(--cinema-emerald);
	}

	.stats-credits a:focus-visible {
		outline: 3px solid var(--cinema-emerald);
		outline-offset: 3px;
	}

	@media (max-width: 760px) {
		.stats-credits {
			margin-top: 28px;
			padding: 14px;
			font-size: 12px;
		}
	}
</style>
