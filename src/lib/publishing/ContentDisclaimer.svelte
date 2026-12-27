<script lang="ts">
	import Icon from './Icon.svelte';
	/**
	 * The single page-level Breadmoji content notice. Rendered once per page —
	 * above the archive feed, or once in the continuous viewer shell. Never on
	 * cards, sidebar entries, or individual article sections.
	 */

	// Tooltip toggle for touch/keyboard users; Escape or outside click dismisses it.
	let tipOpen = $state(false);
	let wrapperEl = $state<HTMLSpanElement>();
	let triggerEl = $state<HTMLButtonElement>();

	function handleDocumentKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && tipOpen) {
			tipOpen = false;
			triggerEl?.blur();
		}
	}

	function handleDocumentClick(event: MouseEvent) {
		if (tipOpen && wrapperEl && event.target instanceof Node && !wrapperEl.contains(event.target)) {
			tipOpen = false;
		}
	}
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleDocumentKeydown} />

<aside class="content-disclaimer" aria-label="Content notice">
	<div class="disclaimer-body">
		<p class="disclaimer-short"><strong>Fiction and satire.</strong> All Breadmoji members can edit this feed.</p>
		<span class="disclaimer-full" class:tip-open={tipOpen} bind:this={wrapperEl}>
			<button
				type="button"
				class="disclaimer-trigger"
				bind:this={triggerEl}
				title="Full disclaimer"
				aria-describedby="disclaimer-tip"
				aria-expanded={tipOpen}
				onclick={() => (tipOpen = !tipOpen)}
				onblur={() => (tipOpen = false)}
			>
				<span class="trigger-label">Full disclaimer</span>
				<span class="trigger-icon" aria-hidden="true"><Icon name="info" size={16}/></span>
			</button>
			<span class="disclaimer-tip" id="disclaimer-tip" role="tooltip">
				Names, characters, places, and incidents featured are either products of the authors&#8217; imaginations or used fictitiously. Any resemblance to actual persons, living or dead, is entirely coincidental, except where used for satire. This feed can be edited by all members of Breadmoji. Its contents do not necessarily reflect the views of their authors.
			</span>
		</span>
	</div>
</aside>

<style>
	.content-disclaimer {
		/* The box measures itself so the trigger can collapse to an icon whenever
		   the short notice and its label no longer share one line. */
		container-type: inline-size;
		position: relative;
		z-index: 20;
		/* A comic caption box: the narrator's aside before the story starts. */
		background: var(--notice, #d9d2e8); color: var(--heading, #171122); border: 3px solid var(--rule, #171122);
		padding: 10px 14px; font-size: 14px; line-height: 1.45;
	}
	.disclaimer-body {
		display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 18px;
	}
	.disclaimer-short { margin: 0; max-width: 72ch; }
	.disclaimer-short strong {
		margin-right: 4px; font-family: 'Exo 2', 'Exo 2 Fallback', sans-serif; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase;
	}
	.disclaimer-full { flex: none; }
	.disclaimer-trigger {
		position: relative;
		display: inline-flex; align-items: center; gap: 6px; min-height: 24px; padding: 0;
		border: 0; background: none; color: inherit; font: inherit; font-weight: 650;
		text-decoration: underline; text-underline-offset: 3px; white-space: nowrap;
		cursor: pointer;
	}
	.disclaimer-trigger::before {
		content: ''; position: absolute; inset: -10px -12px; /* 44px effective target */
	}
	.trigger-icon { display: inline-flex; align-items: center; }
	.disclaimer-tip {
		position: absolute;
		top: calc(100% + 10px);
		right: -3px;
		z-index: 20;
		width: min(440px, 85vw);
		padding: 10px 13px;
		border: 3px solid var(--rule, #171122);
		background: var(--paper, #fffbf2);
		color: var(--heading, #171122);
		font-size: 13px;
		font-weight: 500;
		line-height: 1.5;
		text-align: left;
		pointer-events: none;
		visibility: hidden;
		opacity: 0;
		transition: opacity 120ms;
	}
	.disclaimer-full:hover .disclaimer-tip,
	.disclaimer-trigger:focus-visible + .disclaimer-tip,
	.disclaimer-full.tip-open .disclaimer-tip {
		visibility: visible;
		opacity: 1;
	}

	/* ~604px = the short notice + gap + "Full disclaimer" and icon on one line. Below it the
	   label would wrap to a line of its own, so the trigger becomes an icon that
	   sits beside the wrapped notice instead. */
	@container (max-width: 610px) {
		.disclaimer-body { flex-wrap: wrap; align-items: flex-start; column-gap: 12px; }
		.disclaimer-short { flex: 1 1 0; min-width: 0; }
		.trigger-label {
			position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
		}
		.disclaimer-trigger { justify-content: center; width: 22px; min-height: 22px; text-decoration: none; }
		.disclaimer-trigger::before { inset: -11px; }
		.disclaimer-full.tip-open .trigger-icon,
		.disclaimer-trigger:hover .trigger-icon { color: var(--rule, #171122); }
		.disclaimer-full.tip-open .trigger-icon :global(svg) { fill: currentColor; }
		.disclaimer-full.tip-open .trigger-icon :global(path) { stroke: var(--notice, #d9d2e8); }
		.disclaimer-tip {
			width: min(360px, calc(100cqi + 28px));
		}
	}
</style>
