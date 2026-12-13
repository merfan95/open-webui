<script lang="ts">
	import { getContext } from 'svelte';
	import { WEBUI_NAME } from '$lib/stores';
	import { WEBUI_VERSION } from '$lib/constants';
	import { formatDateDetails, formatElapsedShort, formatShortDate } from '$lib/utils';
	import Spinner from '$lib/components/common/Spinner.svelte';

	const i18n: any = getContext('i18n');

	type RecentChat = {
		id: string;
		title?: string;
		updated_at?: number;
		last_read_at?: number | null;
		active?: boolean;
		pending_approval?: boolean;
	};

	export let chats: RecentChat[] = [];
	export let showIdentifier = false;

	const formatTime = (seconds: number) =>
		Date.now() / 1000 - seconds < 7 * 86400
			? formatElapsedShort(seconds)
			: formatShortDate(seconds, $i18n.language);

	const isUnread = (chat: RecentChat) =>
		!chat.active && (chat.last_read_at == null || (chat.updated_at ?? 0) > chat.last_read_at);
</script>

<div class="w-full text-start">
	<div class="mb-1.5 flex items-center gap-1.5 px-1">
		<span class="size-1.5 rounded-full bg-[var(--brand-primary)]" aria-hidden="true"></span>
		<h3 id="recent-chats-heading" class="text-xs font-medium text-base-500 dark:text-base-400">
			{$i18n.t('chat.placeholder.recentChats')}
		</h3>
	</div>

	<ul
		aria-labelledby="recent-chats-heading"
		class="rounded-2xl border border-[#EADBD0]/80 bg-white/75 p-1.5 backdrop-blur-sm shadow-[0_2px_10px_-4px_rgba(31,25,21,0.05)] dark:border-white/[0.08] dark:bg-white/[0.03]"
	>
		{#each chats as chat (chat.id)}
			{@const unread = isUnread(chat)}
			<li>
				<a
					href="/c/{chat.id}"
					class="group flex items-center gap-2.5 h-8 px-2.5 rounded-xl text-sm transition-colors duration-100 hover:bg-[var(--brand-primary-soft)]/70 dark:hover:bg-[var(--brand-primary-soft)]"
					title={chat.updated_at ? formatDateDetails(chat.updated_at, $i18n.language) : undefined}
				>
					{#if chat.pending_approval}
						<span
							class="size-1.5 shrink-0 rounded-full bg-amber-500"
							role="status"
							aria-label={$i18n.t('Waiting for approval')}
						></span>
					{:else if chat.active}
						<span class="shrink-0"><Spinner className="size-3" /></span>
					{:else if unread}
						<span
							class="size-1.5 shrink-0 rounded-full bg-[var(--brand-primary)]"
							aria-hidden="true"
						></span>
					{:else}
						<span
							class="size-1.5 shrink-0 rounded-full bg-base-300 group-hover:bg-[var(--brand-primary-light)] dark:bg-base-600 transition-colors"
							aria-hidden="true"
						></span>
					{/if}
					<span
						dir="auto"
						class="flex-1 min-w-0 truncate transition-colors duration-100 group-hover:text-base-900 dark:group-hover:text-base-50 {unread
							? 'font-medium text-base-900 dark:text-base-100'
							: 'text-base-600 dark:text-base-300'}"
					>
						{chat.title}
					</span>
					{#if chat.updated_at}
						<span class="shrink-0 text-xs tabular-nums text-base-400 dark:text-base-500">
							{formatTime(chat.updated_at)}
						</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>

	{#if showIdentifier}
		<div class="mt-2.5 text-center text-xs text-base-500 dark:text-base-400">
			{$WEBUI_NAME} ‧ v{WEBUI_VERSION}
		</div>
	{/if}
</div>
