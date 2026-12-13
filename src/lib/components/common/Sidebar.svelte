<script lang="ts">
	import { getContext } from 'svelte';
	import { fade, slide } from 'svelte/transition';
	import { isRtlDocument, resolveHorizontalSide, type LogicalHorizontalSide } from '$lib/utils/direction';

	const i18n = getContext<any>('i18n');

	export let show = false;
	export let side: LogicalHorizontalSide = 'right';
	export let width = '200px';

	export let className = '';
	export let duration = 100;

	$: resolvedSide = resolveHorizontalSide(side, isRtlDocument($i18n?.language));
</script>

{#if show}
	<!-- svelte-ignore a11y-no-static-element-interactions -->
	<div
		class="absolute z-20 top-0 right-0 left-0 bottom-0 bg-base-0/20 dark:bg-base-1000/5 w-full min-h-full h-full flex justify-center overflow-hidden overscroll-contain"
		on:mousedown={() => {
			show = false;
		}}
		transition:fade={{ duration: duration }}
	/>

	<div
		class="absolute z-30 shadow-xl {resolvedSide === 'right' ? 'right-0' : 'left-0'} top-0 bottom-0"
		transition:slide={{ duration: duration, axis: 'x' }}
	>
		<div class="{className} h-full" style="width: {show ? width : '0px'}">
			<slot />
		</div>
	</div>
{/if}
