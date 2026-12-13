<script lang="ts">
	import Fuse from 'fuse.js';
	import { getContext } from 'svelte';
	import { settings, WEBUI_NAME } from '$lib/stores';
	import { WEBUI_VERSION } from '$lib/constants';

	const i18n = getContext('i18n');

	export let suggestionPrompts = [];
	export let className = '';
	export let inputValue = '';
	export let onSelect = () => {};

	let sortedPrompts = [];

	const fuseOptions = {
		keys: ['content', 'title'],
		threshold: 0.5
	};

	let fuse;
	let filteredPrompts = [];

	$: fuse = new Fuse(sortedPrompts, fuseOptions);
	$: if (fuse) getFilteredPrompts(inputValue);

	function arraysEqual(a, b) {
		if (a.length !== b.length) return false;
		for (let i = 0; i < a.length; i++) {
			if (a[i] !== b[i]) {
				return false;
			}
		}
		return true;
	}

	const getFilteredPrompts = (inputValue) => {
		if (inputValue.length > 500) {
			filteredPrompts = [];
		} else {
			const newFilteredPrompts =
				inputValue.trim() && fuse
					? fuse.search(inputValue.trim()).map((result) => result.item)
					: sortedPrompts;

			if (!arraysEqual(filteredPrompts, newFilteredPrompts)) {
				filteredPrompts = newFilteredPrompts;
			}
		}
	};

	$: if (suggestionPrompts) {
		const list = [...(suggestionPrompts ?? [])];
		// Preserve ordered branded cards when accent/id are specified; shuffle plain custom lists.
		sortedPrompts = list.some((p) => p?.accent) ? list : list.sort(() => Math.random() - 0.5);
	}

	const accentStyles: Record<string, { badge: string; dot: string }> = {
		orange: {
			badge:
				'bg-[#FFF0E5] text-[#C85A17] border border-[#F5CEB0] dark:bg-[#D96B27]/18 dark:text-[#F4A26E] dark:border-[#E68342]/30',
			dot: 'bg-[#D96B27]'
		},
		amber: {
			badge:
				'bg-[#FFF6E0] text-[#B86F10] border border-[#F4DFAA] dark:bg-[#D99B27]/16 dark:text-[#F4C46E] dark:border-[#E6A942]/30',
			dot: 'bg-[#D98A2B]'
		},
		teal: {
			badge:
				'bg-[#E8F8F2] text-[#1D7F5C] border border-[#BCE6D6] dark:bg-[#2E9E75]/16 dark:text-[#6EE0B8] dark:border-[#3BB98B]/30',
			dot: 'bg-[#2E9E75]'
		},
		indigo: {
			badge:
				'bg-[#EEF1FF] text-[#4456C2] border border-[#CBD3FB] dark:bg-[#5B6EE1]/18 dark:text-[#98A6FF] dark:border-[#7888F0]/30',
			dot: 'bg-[#5B6EE1]'
		}
	};

	const accentOrder = ['orange', 'amber', 'teal', 'indigo'];

	const getAccent = (prompt: any, idx: number) => {
		const key = prompt?.accent && accentStyles[prompt.accent] ? prompt.accent : accentOrder[idx % 4];
		return { key, ...accentStyles[key] };
	};
</script>

<div class="mb-2 flex items-center justify-between gap-2 text-xs font-medium text-base-600 dark:text-base-400">
	{#if filteredPrompts.length > 0}
		<div class="flex items-center gap-1.5">
			<span class="size-1.5 rounded-full bg-[var(--brand-primary)]" aria-hidden="true"></span>
			<h3 id="suggestions-heading">{$i18n.t('Suggested')}</h3>
		</div>
	{:else}
		<div
			class="flex w-full {$settings?.landingPageMode === 'chat'
				? '-mt-1'
				: 'text-center items-center justify-center'} self-start text-base-500 dark:text-base-400"
		>
			{$WEBUI_NAME} ‧ v{WEBUI_VERSION}
		</div>
	{/if}
</div>

<div class="w-full">
	{#if filteredPrompts.length > 0}
		<div
			role="list"
			aria-labelledby="suggestions-heading"
			class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-stretch {className}"
		>
			{#each filteredPrompts.slice(0, 4) as prompt, idx (prompt.id || `${prompt.content}-${idx}`)}
				{@const accent = getAccent(prompt, idx)}
				<div role="listitem" class="contents">
					<button
						type="button"
						class="waterfall group flex items-start gap-3 w-full text-start p-3 rounded-2xl border border-[#EADBD0]/85 bg-white/85 backdrop-blur-sm shadow-[0_2px_10px_-4px_rgba(31,25,21,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-primary-border)] hover:bg-white hover:shadow-[0_10px_24px_-10px_rgba(217,107,39,0.22)] dark:border-white/[0.08] dark:bg-white/[0.035] dark:hover:bg-white/[0.06] dark:hover:border-[var(--brand-primary-border)]"
						style="animation-delay: {idx * 45}ms"
						on:click={() => onSelect({ type: 'prompt', data: prompt.content })}
					>
						<div
							class="flex size-8.5 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 {accent.badge}"
							aria-hidden="true"
						>
							{#if accent.key === 'orange'}
								<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
									<path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487a2.25 2.25 0 1 1 3.182 3.182L7.5 20.213 3 21l.787-4.5L16.862 4.487Z" />
								</svg>
							{:else if accent.key === 'amber'}
								<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
									<path stroke-linecap="round" stroke-linejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
								</svg>
							{:else if accent.key === 'teal'}
								<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
									<path stroke-linecap="round" stroke-linejoin="round" d="M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5" />
								</svg>
							{:else}
								<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
									<path stroke-linecap="round" stroke-linejoin="round" d="M3.75 13.5 14.25 2.25 12 10.5h8.25L9.75 21.75 12 13.5H3.75Z" />
								</svg>
							{/if}
						</div>

						<div class="min-w-0 flex-1 leading-snug">
							{#if prompt.title && prompt.title[0] !== ''}
								<div
									class="text-[0.8125rem] font-semibold text-base-800 group-hover:text-base-950 dark:text-base-100 dark:group-hover:text-white transition line-clamp-1"
								>
									{prompt.title[0]}
								</div>
								<div
									class="mt-0.5 text-xs text-base-500 group-hover:text-base-700 dark:text-base-400 dark:group-hover:text-base-300 font-normal line-clamp-1"
								>
									{prompt.title[1]}
								</div>
							{:else}
								<div
									class="text-[0.8125rem] font-semibold text-base-800 group-hover:text-base-950 dark:text-base-100 dark:group-hover:text-white transition line-clamp-1"
								>
									{prompt.content}
								</div>
								<div
									class="mt-0.5 text-xs text-base-500 group-hover:text-base-700 dark:text-base-400 dark:group-hover:text-base-300 font-normal line-clamp-1"
								>
									{$i18n.t('Prompt')}
								</div>
							{/if}
						</div>
					</button>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	/* Waterfall animation for the suggestions */
	@keyframes fadeInUp {
		0% {
			opacity: 0;
			transform: translateY(6px);
		}
		100% {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.waterfall {
		opacity: 0;
		animation-name: fadeInUp;
		animation-duration: 220ms;
		animation-fill-mode: forwards;
		animation-timing-function: ease;
	}
</style>
