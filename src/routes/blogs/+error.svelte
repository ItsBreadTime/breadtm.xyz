<script lang="ts">
	import { page } from '$app/stores';
	import Icon from '$lib/publishing/Icon.svelte';
</script>

<svelte:head><title>Article unavailable · BreadTM</title></svelte:head>

<main id="main-content" class="article-wrap error-stage">
	<section class="error-panel" role="alert">
		<div class="error-rule" aria-hidden="true"></div>
		<header class="error-head">
			<span class="error-code">{$page.status}</span>
			<span class="error-label">Index fault</span>
		</header>
		<div class="error-body">
			<h1 class="error-heading">{$page.status === 404 ? 'Nothing here yet.' : 'Something went wrong.'}</h1>
			<p>{$page.error?.message ?? 'The article could not be loaded.'}</p>
			<a class="blog-button" href="/blogs"><Icon name="arrow-left" size={17} /> Back to blogs</a>
		</div>
	</section>
</main>

<style>
	.error-stage {
		padding-top: 48px;
	}
	.error-panel {
		max-width: 680px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--paper);
		box-shadow: var(--panel-shadow);
	}
	.error-rule {
		height: 5px;
		background: var(--accent);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.error-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 20px;
		background: var(--plate);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.error-code {
		font-family: CommitMono, monospace;
		font-size: 13px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--accent-bright);
	}
	.error-label {
		font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif;
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--masthead-muted);
	}
	.error-body {
		padding: 26px 26px 28px;
	}
	.error-heading {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(26px, 4.2vw, 44px);
		font-weight: 800;
		line-height: 1.12;
		margin: 0 0 12px;
		color: var(--heading);
	}
	p {
		font-size: 17.5px;
		line-height: 1.55;
		color: var(--ink);
		margin: 0 0 24px;
		max-width: 54ch;
	}
	@media (max-width: 760px) {
		.error-stage {
			padding-top: 24px;
		}
		.error-panel {
			box-shadow: var(--card-shadow);
		}
		.error-head {
			padding: 9px 16px;
		}
		.error-body {
			padding: 20px 18px 22px;
		}
		p {
			font-size: 15.5px;
		}
	}
</style>
