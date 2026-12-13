<script lang="ts">
	import { config } from '$lib/stores';
	import { inboxCount } from '$lib/stores/inbox';
	export let className = '-top-1 text-[0.5625rem]';
</script>

{#if $config?.features?.enable_notifications && $inboxCount > 0}
	<span
		aria-hidden="true"
		class="pointer-events-none absolute -end-1.5 flex h-3 min-w-3 items-center justify-center rounded-full bg-[var(--brand-primary)] px-px font-semibold leading-none tabular-nums text-[var(--brand-on-primary)] ring-1 ring-base-50 dark:ring-base-950 {className}"
		>{$inboxCount}</span
	>
{/if}
