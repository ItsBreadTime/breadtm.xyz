<script lang="ts">
	import type { PageData } from './$types';
	import Icon from '$lib/publishing/Icon.svelte';
	import { onMount } from 'svelte';
	let { data }: { data: PageData } = $props();
	let fragment = $state('');
	onMount(() => {
		fragment = window.location.hash;
	});
</script>

<svelte:head>
	<title>Spoilers ahead · {data.post.title}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main id="main-content" class="warning-stage">
	<section class="warning-panel" aria-labelledby="warning-title">
		<div class="warning-rule" aria-hidden="true"></div>
		<header>
			<span class="warning-icon" aria-hidden="true"><Icon name="warning" size={44} /></span>
			<h1 id="warning-title">Spoilers ahead</h1>
		</header>
		<div class="warning-body">
			<h2>{data.post.title}</h2>
			<p class="waiver">You are waiving your rights to avoid spoilers of:</p>
			<ul>
				{#each data.post.spoilers as subject}
					<li>
						<strong>{subject.work}</strong>
						{#if subject.scope}<p>{subject.scope}</p>{/if}
					</li>
				{/each}
			</ul>
			<div class="warning-actions">
				<form method="POST" action={`/blogs/${data.post.slug}?from=${encodeURIComponent(data.back)}${fragment}`}>
					<input type="hidden" name="version" value={data.post.spoilerVersion} />
					<button name="accept" value="yes" type="submit">Continue to article <Icon name="arrow-right" size={20} /></button>
				</form>
				<a href={data.back}>Back to blogs</a>
			</div>
		</div>
	</section>
</main>

<style>
	.warning-stage {
		min-height: calc(100dvh - 72px);
		display: grid;
		place-items: center;
		padding: 48px 24px 72px;
		color: var(--heading);
	}
	.warning-panel {
		width: min(780px, 100%);
		border: var(--site-bw-sm, 2px) solid var(--amber);
		background: var(--paper);
		box-shadow: var(--panel-shadow);
	}
	.warning-rule {
		height: 5px;
		background: var(--amber);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
	}
	.warning-panel header {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		background: var(--plate);
		border-bottom: var(--site-bw-sm, 2px) solid var(--site-outline);
		color: var(--masthead-ink);
	}
	.warning-icon {
		display: grid;
		place-items: center;
		align-self: stretch;
		padding: 18px 24px;
		background: var(--amber);
		border-right: var(--site-bw-sm, 2px) solid var(--site-outline);
		color: var(--amber-ink);
	}
	.warning-panel h1 {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(24px, 3.8vw, 44px);
		font-weight: 800;
		letter-spacing: 0;
		line-height: 1.1;
		margin: 0;
		padding: 20px 26px;
		color: var(--heading);
	}
	.warning-body {
		padding: 28px 32px 32px;
	}
	.warning-body h2 {
		font-family: Orbitron, 'Orbitron Fallback', sans-serif;
		font-size: clamp(20px, 2.5vw, 30px);
		font-weight: 800;
		line-height: 1.18;
		letter-spacing: 0;
		margin: 0 0 12px;
		color: var(--heading);
	}
	.waiver {
		font-size: 18px;
		line-height: 1.5;
		margin: 0 0 20px;
		color: var(--ink);
	}
	.warning-body ul {
		list-style: none;
		margin: 0;
		padding: 0;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		background: var(--panel);
	}
	.warning-body li {
		padding: 14px 18px;
		font-size: 16.5px;
		line-height: 1.5;
		color: var(--ink);
	}
	.warning-body li + li {
		border-top: 1.5px solid var(--rule);
	}
	.warning-body li strong {
		font-size: 19px;
		font-weight: 800;
		color: var(--amber);
	}
	.warning-body li p {
		margin: 3px 0 0;
	}
	.warning-actions {
		display: grid;
		grid-template-columns: 1.25fr 1fr;
		gap: 16px;
		margin-top: 24px;
	}
	.warning-actions :is(a, button) {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		min-height: 56px;
		padding: 12px 18px;
		border: var(--site-bw-sm, 2px) solid var(--frame-strong);
		box-shadow: var(--ctrl-shadow);
		font-family: inherit;
		font-size: 17.5px;
		font-weight: 800;
		text-align: center;
		line-height: 1.25;
		color: var(--heading);
		text-decoration: none;
		background: var(--bay);
	}
	.warning-actions :is(a, button)::before {
		content: '';
		position: absolute;
		inset: -6px -4px -4px -6px;
	}
	.warning-actions button {
		border-color: var(--site-outline);
		background: var(--amber);
		color: var(--amber-ink);
	}
	@media (hover: hover) {
		.warning-actions button:hover {
			background: #ffd24d;
			transform: translate(-1px, -1px);
			box-shadow: 4px 4px 0 var(--site-outline);
		}
		.warning-actions a:hover {
			background: var(--hover);
			border-color: var(--accent);
			transform: translate(-1px, -1px);
			box-shadow: 4px 4px 0 var(--site-outline);
		}
	}
	.warning-actions :is(a, button):active {
		transform: translate(3px, 3px);
		box-shadow: none;
	}
	@media (prefers-reduced-motion: no-preference) {
		.warning-actions :is(a, button) {
			transition:
				transform 110ms ease-out,
				box-shadow 110ms ease-out,
				background-color 110ms,
				border-color 110ms;
		}
	}
	@media (max-width: 760px) {
		.warning-stage {
			padding: 28px 14px 44px;
		}
		.warning-panel {
			box-shadow: var(--card-shadow);
		}
		.warning-icon {
			padding: 14px 16px;
		}
		.warning-icon :global(svg) {
			width: 32px;
			height: 32px;
		}
		.warning-panel h1 {
			padding: 16px 16px;
		}
		.warning-body {
			padding: 20px 18px 22px;
		}
		.waiver {
			font-size: 16px;
		}
		.warning-body li {
			padding: 12px 14px;
			font-size: 15.5px;
		}
		.warning-body li strong {
			font-size: 18px;
		}
		.warning-actions {
			grid-template-columns: 1fr;
			gap: 12px;
			margin-top: 20px;
		}
		.warning-actions :is(a, button) {
			font-size: 16.5px;
			min-height: 52px;
		}
	}
</style>
