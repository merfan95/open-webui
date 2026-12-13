<script lang="ts">
	import { BRANDING } from '$lib/branding';
	import { WEBUI_API_BASE_URL, WEBUI_BASE_URL } from '$lib/constants';
	import { marked } from 'marked';
	import DOMPurify from 'dompurify';

	import { config, user, recentChats, refreshRecentChats } from '$lib/stores';
	import { onMount, getContext } from 'svelte';

	import { fade } from 'svelte/transition';

	import Suggestions from './Suggestions.svelte';
	import RecentChats from './RecentChats.svelte';
	import { sanitizeResponseContent } from '$lib/utils';
	import {
		resolveLocalizedModelDescription,
		resolveLocalizedModelName,
		resolveLocalizedModelPromptSuggestions,
		resolveLocalizedPromptSuggestions
	} from '$lib/utils/localizedContent';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import EyeSlash from '$lib/components/icons/EyeSlash.svelte';
	import { getChatContext } from '$lib/components/chat/context';
	import { firstNameOf, getGreeting } from '$lib/utils/greeting';

	const { models: _models, temporary } = getChatContext();

	const i18n: any = getContext('i18n');

	export let modelIds = [];
	export let models = [];
	export let atSelectedModel;

	export let onSelect = (e) => {};

	let mounted = false;
	let selectedModelIdx = 0;
	let selectedModel;
	let selectedModelName = '';
	let selectedModelDescription = '';
	let selectedSuggestionPrompts = [];

	$: brandChat = {
		...BRANDING.chat,
		...($config?.branding?.chat ?? {})
	};
	$: brandAssets = {
		...BRANDING.assets,
		...($config?.branding?.assets ?? {})
	};

	$: if (modelIds.length > 0) {
		selectedModelIdx = models.length - 1;
	}

	$: models = modelIds.map((id) => ($_models ?? []).find((m) => m.id === id));
	$: selectedModel = atSelectedModel ?? models[selectedModelIdx];
	$: selectedModelName = resolveLocalizedModelName(selectedModel, $i18n.language);
	$: selectedModelDescription =
		$config?.license_metadata?.chat_placeholder_description ||
		resolveLocalizedModelDescription(selectedModel, $i18n.language);

	$: firstName = firstNameOf($user?.name);
	$: showGreeting = !!firstName && !selectedModelDescription;
	$: greeting = getGreeting((key, options) => $i18n.t(key, options), firstName);

	$: modelSuggestionPrompts =
		resolveLocalizedModelPromptSuggestions(atSelectedModel, $i18n.language) ??
		resolveLocalizedModelPromptSuggestions(models[selectedModelIdx], $i18n.language);
	$: showRecentChats = !modelSuggestionPrompts?.length && ($recentChats?.length ?? 0) > 0;
	$: waitingForRecentChats = !modelSuggestionPrompts?.length && $recentChats === null;
	$: configuredSuggestionPrompts =
		modelSuggestionPrompts ??
		resolveLocalizedPromptSuggestions(
			$config?.default_prompt_suggestions,
			$config?.default_prompt_suggestions_i18n ?? {},
			$i18n.language,
			(key) => $i18n.t(key)
		);
	$: selectedSuggestionPrompts =
		configuredSuggestionPrompts?.length > 0
			? configuredSuggestionPrompts
			: brandChat.starterPrompts ?? [];

	onMount(() => {
		mounted = true;
		refreshRecentChats(localStorage.token);
	});
</script>

{#key mounted}
	<div class="m-auto w-full max-w-[58rem] px-5 sm:px-8 lg:px-16">
		<div class="flex justify-start" class:hidden={showGreeting}>
			<div class="flex -space-x-4 mb-1" in:fade={{ duration: 200 }}>
				{#each models as model, modelIdx}
					<button
						aria-hidden={models.length <= 1}
						tabindex={models.length > 1 ? 0 : -1}
						aria-label={$i18n.t('Get information on {{name}} in the UI', {
							name: resolveLocalizedModelName(model, $i18n.language)
						})}
						on:click={() => {
							selectedModelIdx = modelIdx;
						}}
					>
						<Tooltip
							content={DOMPurify.sanitize(
								marked.parse(
									sanitizeResponseContent(selectedModelDescription).replaceAll('\n', '<br>')
								)
							)}
							allowHTML={true}
							placement="inline-end"
						>
							<img
								src={`${WEBUI_API_BASE_URL}/models/model/profile/image?id=${model?.id}&lang=${$i18n.language}&v=${model?.info?.updated_at}`}
								class="size-[2.7rem] rounded-2xl ring-2 ring-[var(--brand-primary-border)] shadow-sm"
								alt=""
								draggable="false"
								on:error={(e) => {
									e.currentTarget.src = '/static/favicon.png';
								}}
							/>
						</Tooltip>
					</button>
				{/each}
			</div>
		</div>

		{#if $temporary}
			<Tooltip
				content={$i18n.t("This chat won't appear in history and your messages will not be saved.")}
				className="w-full flex justify-start mb-1"
				placement="top"
			>
				<div
					class="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-primary-border)] bg-[var(--brand-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--brand-primary-text)] mt-1 w-fit"
				>
					<EyeSlash strokeWidth="2" className="size-3.5" />{$i18n.t('Temporary Chat')}
				</div>
			</Tooltip>
		{/if}

		<div
			class="mt-2 mb-5 text-start flex items-center gap-4 text-base-900 dark:text-base-100"
		>
			{#if showGreeting}
				<div
					class="hidden sm:flex size-12 shrink-0 items-center justify-center rounded-2xl border border-[#EED7C3] bg-white/95 p-2 shadow-sm dark:border-[#E68342]/30 dark:bg-[#231B16]"
					in:fade={{ duration: 200 }}
				>
					<img
						src="{WEBUI_BASE_URL}{brandAssets.logo}"
						class="size-full rounded-xl object-contain"
						alt=""
						draggable="false"
					/>
				</div>
			{/if}

			<div class="min-w-0">
				<h2
					class="text-2xl sm:text-3xl font-bold tracking-tight line-clamp-1"
					class:capitalize={!showGreeting}
					in:fade={{ duration: 200 }}
				>
					{#if showGreeting}
						{greeting}
					{:else if selectedModelName}
						{selectedModelName}
					{:else}
						{$i18n.t('Hello, {{name}}', { name: $user?.name })}
					{/if}
				</h2>

				<div in:fade={{ duration: 200, delay: 120 }}>
					{#if selectedModelDescription}
						<div
							class="mt-1 text-sm sm:text-base font-normal text-base-500 dark:text-base-400 line-clamp-3 markdown"
						>
							{@html DOMPurify.sanitize(
								marked.parse(
									sanitizeResponseContent(selectedModelDescription).replaceAll('\n', '<br>')
								)
							)}
						</div>
						{#if models[selectedModelIdx]?.info?.meta?.user && (!models[selectedModelIdx]?.info?.meta?.user.community || $config?.features.enable_community_sharing)}
							<div class="mt-0.5 text-sm font-normal text-base-400 dark:text-base-500">
								{$i18n.t('By')}
								{models[selectedModelIdx]?.info?.meta?.user.name ||
									`@${models[selectedModelIdx]?.info?.meta?.user.username}`}
							</div>
						{/if}
					{:else}
						<div class="mt-1 text-sm text-base-500 dark:text-base-400 line-clamp-1">
							{brandChat.welcomeSubtitle}
						</div>
					{/if}
				</div>
			</div>
		</div>

		<div class="w-full flex flex-col gap-4" in:fade={{ duration: 200, delay: 180 }}>
			{#if selectedSuggestionPrompts?.length > 0}
				<div in:fade={{ duration: 150 }}>
					<Suggestions suggestionPrompts={selectedSuggestionPrompts} {onSelect} />
				</div>
			{/if}

			{#if showRecentChats}
				<div in:fade={{ duration: 150 }}>
					<RecentChats chats={$recentChats} showIdentifier={false} />
				</div>
			{:else if waitingForRecentChats && !selectedSuggestionPrompts?.length}
				<div class="min-h-[6rem]"></div>
			{/if}
		</div>
	</div>
{/key}
