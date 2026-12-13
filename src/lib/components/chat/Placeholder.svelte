<script lang="ts">
	import type { MachineContext } from '$lib/types';
	import type { FolderSection } from '$lib/utils/folders';
	import type { Writable } from 'svelte/store';
	import { toast } from 'svelte-sonner';
	import { marked } from 'marked';
	import DOMPurify from 'dompurify';

	import { onMount, getContext, tick, createEventDispatcher } from 'svelte';
	import { blur, fade } from 'svelte/transition';

	const dispatch = createEventDispatcher();

	import { updateFolderById } from '$lib/apis/folders';

	import { config, user, selectedFolder, recentChats, refreshRecentChats } from '$lib/stores';
	import { sanitizeResponseContent, extractCurlyBraceWords } from '$lib/utils';
	import {
		resolveLocalizedModelDescription,
		resolveLocalizedModelName,
		resolveLocalizedModelPromptSuggestions,
		resolveLocalizedPromptSuggestions
	} from '$lib/utils/localizedContent';
	import { BRANDING } from '$lib/branding';
	import { WEBUI_API_BASE_URL, WEBUI_BASE_URL } from '$lib/constants';
	import { firstNameOf, getGreeting } from '$lib/utils/greeting';

	import Suggestions from './Suggestions.svelte';
	import ContinueFolders from './ContinueFolders.svelte';
	import RecentChats from './RecentChats.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import EyeSlash from '$lib/components/icons/EyeSlash.svelte';
	import MessageInput from './MessageInput.svelte';
	import FolderPlaceholder from './Placeholder/FolderPlaceholder.svelte';
	import { getChatContext } from '$lib/components/chat/context';

	const { models: _models, temporary } = getChatContext();

	const i18n: any = getContext('i18n');

	export let createMessagePair: Function;
	export let stopResponse: Function;

	export let autoScroll = false;
	export let callActive = false;
	export let callEnabled = true;

	export let atSelectedModel: Model | undefined;
	export let selectedModels: [''];
	export let onModelSelect: (models: string[]) => void = () => {};
	export let chatFiles: any[] = [];
	export let params: Record<string, any> = {};
	export let onParamChange: (key: string, value: unknown) => void = () => {};

	export let history;
	export let chatId = '';
	export let onNewFolderChat: () => void = () => {};
	export let folderTabActions: import('svelte').Snippet | undefined = undefined;

	export let prompt = '';
	export let files = [];
	export let machineContext: MachineContext | null = null;
	export let machineSelectionEnabled = true;
	export let disabled = false;
	export let placeholder = '';
	export let selectedMachineId: Pick<Writable<string | null>, 'subscribe' | 'set'>;
	export let machineSkills: Writable<any[]>;
	export let messageInput = null;
	export let autofocus = true;

	export let selectedToolIds = [];
	export let selectedSkillIds = [];
	export let selectedFilterIds = [];
	export let pendingOAuthTools = [];

	export let showCommands = false;

	export let imageGenerationEnabled = false;
	export let selectedImageModelId = '';
	export let videoGenerationEnabled = false;
	export let selectedVideoModelId = '';
	export let codeInterpreterEnabled = false;
	export let webSearchEnabled = false;
	export let toolApprovalMode = 'full';
	export let onToolApprovalModeChange: Function = () => {};
	export let oauthRedirectHandler: Function = () => {};

	export let onUpload: Function = (e) => {};
	export let onUpdate: (data?: { file?: any }) => void = () => {};
	export let onSelect = (e) => {};
	export let onTemporaryChange: ((value: boolean) => void) | null = null;
	export let onChange = (e) => {};
	export let onWebSearchToggle: Function = () => {};
	export let messageQueue: { id: string; prompt: string; files: any[] }[] = [];
	export let onQueueSendNow: (id: string) => void = () => {};
	export let onQueueEdit: (id: string) => void = () => {};
	export let onQueueDelete: (id: string) => void = () => {};
	export let askUser = {
		show: false,
		questions: [],
		allowOther: true,
		timeoutMs: null,
		onConfirm: (_value: any) => {},
		onCancel: () => {}
	};

	export let dragged = false;

	// Height of the floating folder composer, so lists can scroll clear of it.
	let composerHeight = 0;
	// The composer belongs with the folder's overview, chats and files, not its notes or automations.
	export let folderSection: FolderSection = 'overview';
	$: folderComposer = ['overview', 'chats', 'files'].includes(folderSection);

	let models = [];
	export let selectedModelIdx = 0;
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

	$: models = selectedModels.map((id) => ($_models ?? []).find((m) => m.id === id));
	$: selectedModel = atSelectedModel ?? models[selectedModelIdx];
	$: selectedModelName = resolveLocalizedModelName(selectedModel, $i18n.language);
	$: selectedModelDescription =
		$config?.license_metadata?.chat_placeholder_description ||
		resolveLocalizedModelDescription(selectedModel, $i18n.language);

	// Time-of-day greeting, unless the model (or license) gives the placeholder a description.
	$: firstName = firstNameOf($user?.name);
	$: showGreeting = !!firstName && !selectedModelDescription;
	$: greeting = getGreeting((key, options) => $i18n.t(key, options), firstName);
	// The model's own suggestions come first, then configured suggestions, then branded starter cards.
	$: modelSuggestionPrompts =
		resolveLocalizedModelPromptSuggestions(atSelectedModel, $i18n.language) ??
		resolveLocalizedModelPromptSuggestions(models[selectedModelIdx], $i18n.language);
	$: showRecentChats = !modelSuggestionPrompts?.length && ($recentChats?.length ?? 0) > 0;
	// Until recent chats first load, show neither rather than flash the defaults.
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
		refreshRecentChats(localStorage.token);
	});

	// True when viewing a shared folder the current user doesn't own AND lacks write access
	$: folderReadOnly =
		$selectedFolder != null &&
		$user?.role !== 'admin' &&
		$selectedFolder.user_id !== $user?.id &&
		!$selectedFolder.write_access;
</script>

{#snippet composer(defaultPlaceholder = '')}
	<MessageInput
		{selectedMachineId}
		{autofocus}
		{machineSelectionEnabled}
		{disabled}
		{machineSkills}
		{chatId}
		{onTemporaryChange}
		bind:machineContext
		{callActive}
		{callEnabled}
		bind:this={messageInput}
		{history}
		bind:selectedModels
		{onModelSelect}
		bind:chatFiles
		bind:params
		{onParamChange}
		bind:files
		bind:prompt
		bind:autoScroll
		bind:selectedToolIds
		bind:selectedSkillIds
		bind:selectedFilterIds
		bind:imageGenerationEnabled
		bind:selectedImageModelId
		bind:videoGenerationEnabled
		bind:selectedVideoModelId
		bind:codeInterpreterEnabled
		bind:webSearchEnabled
		bind:atSelectedModel
		bind:showCommands
		bind:dragged
		{pendingOAuthTools}
		{oauthRedirectHandler}
		{toolApprovalMode}
		{onToolApprovalModeChange}
		{stopResponse}
		{createMessagePair}
		placeholder={placeholder || defaultPlaceholder}
		{onChange}
		{onUpload}
		{onUpdate}
		{messageQueue}
		{onQueueSendNow}
		{onQueueEdit}
		{onQueueDelete}
		{askUser}
		{onWebSearchToggle}
		on:chatVariables
		on:submit={(e) => {
			dispatch('submit', e.detail);
		}}
	/>
{/snippet}

<div
	class="w-full {$selectedFolder
		? 'flex h-full min-h-0 flex-col overflow-hidden'
		: 'm-auto max-w-[58rem] overflow-x-clip px-2 sm:px-6 md:@3xl:px-16 py-10 sm:py-16'} text-center"
>
	<!-- In a folder, temporary mode shows on the composer alone. -->
	{#if $temporary && !$selectedFolder}
		<Tooltip
			content={$i18n.t("This chat won't appear in history and your messages will not be saved.")}
			className="w-full flex justify-center mb-2"
			placement="top"
		>
			<div
				class="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-primary-border)] bg-[var(--brand-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--brand-primary-text)] my-1 w-fit"
			>
				<EyeSlash strokeWidth="2" className="size-3.5" />{$i18n.t('Temporary Chat')}
			</div>
		</Tooltip>
	{/if}

	{#if $selectedFolder}
		<div
			class="relative min-h-0 w-full flex-1"
			style="--folder-composer-space: {folderReadOnly || !folderComposer ? 0 : composerHeight}px"
		>
			<FolderPlaceholder
				folder={$selectedFolder}
				readOnly={folderReadOnly}
				bind:folderTabActions
				bind:folderSection
				onNewChat={onNewFolderChat}
			/>

			{#if !folderReadOnly}
				<!-- Same mount as the in-chat composer, floating over the list and board. -->
				<div
					class="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-base-0 from-40% to-transparent pt-8 pb-[max(0.5rem,calc(env(safe-area-inset-bottom)/2))] text-start dark:from-base-900 {dragged
						? 'z-0'
						: 'z-10'}"
					class:hidden={!folderComposer}
					bind:clientHeight={composerHeight}
				>
					<div class="pointer-events-auto">
						{@render composer()}
					</div>
				</div>
			{/if}
		</div>
	{:else}
		<div
			class="w-full shrink-0 text-base-900 dark:text-base-100 text-center flex items-center justify-center"
		>
			<div class="w-full flex flex-col justify-center items-center">
				{#if showGreeting}
					<div class="mb-3 flex flex-col items-center gap-2.5" in:fade={{ duration: 150 }}>
						<div class="relative flex items-center justify-center">
							<div
								aria-hidden="true"
								class="pointer-events-none absolute -inset-2 rounded-3xl bg-[#F29652]/25 blur-lg dark:bg-[#D96B27]/25"
							></div>
							<div
								class="relative flex size-13 items-center justify-center rounded-2xl border border-[#EED7C3] bg-white/95 p-2 shadow-sm dark:border-[#E68342]/30 dark:bg-[#231B16]"
							>
								<img
									src="{WEBUI_BASE_URL}{brandAssets.logo}"
									class="size-full rounded-xl object-contain"
									alt=""
									draggable="false"
								/>
							</div>
						</div>

						<span
							class="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-primary-border)] bg-[var(--brand-primary-soft)] px-2.5 py-0.5 text-[0.7rem] font-medium text-[var(--brand-primary-text)]"
						>
							<span class="size-1.5 rounded-full bg-[var(--brand-primary)]"></span>
							{brandChat.welcomeBadge}
						</span>
					</div>

					<h2
						class="px-5 max-w-xl text-2xl sm:text-[1.75rem] font-bold tracking-tight text-base-900 dark:text-base-50 line-clamp-1"
						in:fade={{ duration: 150 }}
					>
						{greeting}
					</h2>
				{:else}
					<div class="flex flex-row justify-center items-center gap-3 w-fit px-5 max-w-xl">
						<div class="flex shrink-0 justify-center">
							<div class="flex -space-x-4 mb-0.5" in:fade={{ duration: 100 }}>
								{#each models as model, modelIdx}
									<Tooltip
										content={(models[modelIdx]?.info?.meta?.tags ?? [])
											.map((tag) => tag.name.toUpperCase())
											.join(', ')}
										placement="top"
									>
										<button
											aria-hidden={models.length <= 1}
											tabindex={models.length > 1 ? 0 : -1}
											aria-label={$i18n.t('Get information on {{name}} in the UI', {
												name: models[modelIdx]?.name
											})}
											on:click={() => {
												selectedModelIdx = modelIdx;
											}}
										>
											<img
												src={`${WEBUI_API_BASE_URL}/models/model/profile/image?id=${model?.id}&lang=${$i18n.language}&v=${model?.info?.updated_at}`}
												class="size-10 @sm:size-11 rounded-2xl ring-2 ring-[var(--brand-primary-border)] shadow-sm"
												aria-hidden="true"
												draggable="false"
												on:error={(e) => {
													e.currentTarget.src = '/static/favicon.png';
												}}
											/>
										</button>
									</Tooltip>
								{/each}
							</div>
						</div>

						<h2
							class="text-2xl sm:text-[1.75rem] font-bold tracking-tight line-clamp-1 flex items-center"
							in:fade={{ duration: 100 }}
						>
							{#if selectedModelName}
								<Tooltip
									as="span"
									content={selectedModelName}
									placement="top"
									className=" flex items-center "
								>
									<span class="line-clamp-1">
										{selectedModelName}
									</span>
								</Tooltip>
							{:else}
								{$i18n.t('Hello, {{name}}', { name: $user?.name })}
							{/if}
						</h2>
					</div>
				{/if}

				<div class="flex mt-1.5 mb-2">
					<div in:fade={{ duration: 150, delay: 50 }}>
						{#if selectedModelDescription}
							<Tooltip
								className=" w-fit"
								content={DOMPurify.sanitize(
									marked.parse(
										sanitizeResponseContent(selectedModelDescription).replaceAll('\n', '<br>')
									)
								)}
								allowHTML={true}
								placement="top"
							>
								<div
									class="mt-0.5 px-2 text-sm font-normal text-base-500 dark:text-base-400 line-clamp-2 max-w-xl markdown"
								>
									{@html DOMPurify.sanitize(
										marked.parse(
											sanitizeResponseContent(selectedModelDescription).replaceAll('\n', '<br>')
										)
									)}
								</div>
							</Tooltip>

							{#if models[selectedModelIdx]?.info?.meta?.user && (!models[selectedModelIdx]?.info?.meta?.user.community || $config?.features.enable_community_sharing)}
								<div class="mt-0.5 text-sm font-normal text-base-400 dark:text-base-500">
									{$i18n.t('By')}
									{models[selectedModelIdx]?.info?.meta?.user.name ||
										`@${models[selectedModelIdx]?.info?.meta?.user.username}`}
								</div>
							{/if}
						{:else}
							<p class="px-4 text-xs sm:text-sm font-normal text-base-500 dark:text-base-400 max-w-lg">
								{brandChat.welcomeSubtitle}
							</p>
						{/if}
					</div>
				</div>
			</div>
		</div>

		<div
			class="relative text-base font-normal mx-auto @md:max-w-3xl py-3 w-full {atSelectedModel
				? 'mt-2'
				: ''}"
		>
			<div
				aria-hidden="true"
				class="pointer-events-none absolute -inset-x-6 -inset-y-2 rounded-[3rem] bg-[#FFCFAA]/20 blur-2xl dark:bg-[#D96B27]/10"
			></div>
			<div class="relative">
				{@render composer($i18n.t('How can I help you today?'))}
			</div>
		</div>

		<div class="mx-auto max-w-3xl mt-4" in:fade={{ duration: 200, delay: 150 }}>
			<div class="mx-2 sm:mx-5 flex flex-col gap-4">
				{#if !$temporary}
					<ContinueFolders />
				{/if}

				{#if selectedSuggestionPrompts?.length > 0}
					<div in:fade={{ duration: 150 }}>
						<Suggestions
							suggestionPrompts={selectedSuggestionPrompts}
							inputValue={prompt}
							{onSelect}
						/>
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
	{/if}
</div>
