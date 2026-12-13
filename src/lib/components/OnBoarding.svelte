<script>
	import { getContext } from 'svelte';
	import { BRANDING } from '$lib/branding';
	import { WEBUI_NAME } from '$lib/stores';
	const i18n = getContext('i18n');

	export let show = true;
	export let getStartedHandler = () => {};

	let videoElement;
	let playOnInteractionRegistered = false;

	function playBackgroundVideo() {
		if (!videoElement) {
			return;
		}

		videoElement.play().catch(() => {
			if (playOnInteractionRegistered) {
				return;
			}

			playOnInteractionRegistered = true;

			const playOnInteraction = () => {
				videoElement.play().catch(() => {});
				document.removeEventListener('click', playOnInteraction);
				document.removeEventListener('touchstart', playOnInteraction);
				playOnInteractionRegistered = false;
			};

			document.addEventListener('click', playOnInteraction);
			document.addEventListener('touchstart', playOnInteraction);
		});
	}

	$: if (show && videoElement) {
		playBackgroundVideo();
	}
</script>

{#if show}
	<div class="relative h-screen max-h-[100dvh] w-full overflow-hidden text-white">
		<div class="fixed top-6 start-6 z-50 flex items-center gap-2.5 sm:top-10 sm:start-10">
			<img
				id="logo"
				crossorigin="anonymous"
				src={BRANDING.assets.logo}
				class="size-8 rounded-xl shadow-md"
				alt={$WEBUI_NAME}
			/>
			<span class="text-sm font-medium text-white/90">{$WEBUI_NAME}</span>
		</div>

		<video
			bind:this={videoElement}
			class="absolute inset-0 h-full w-full object-cover"
			src="/assets/welcome.mp4"
			autoplay
			muted
			loop
			playsinline
			preload="auto"
			poster="/assets/welcome.webp"
			aria-hidden="true"
		></video>

		<div
			class="absolute inset-0 bg-gradient-to-t from-[#16100C]/90 via-[#16100C]/45 to-[#D96B27]/15"
		></div>

		<div class="relative z-10 flex h-screen max-h-[100dvh] w-full">
			<div class="flex w-full flex-col justify-end px-6 pb-8 sm:px-10 sm:pb-10 lg:px-16 lg:pb-14">
				<div class="max-w-3xl">
					<div
						class="mb-4 inline-flex items-center gap-2 rounded-full border border-[#F2A068]/35 bg-[#D96B27]/20 px-3 py-1 text-xs font-medium text-[#FFD9BE] backdrop-blur-sm"
					>
						<span class="size-1.5 rounded-full bg-[#F2A068]"></span>
						{$WEBUI_NAME}
					</div>

					<h1 class="m-0 max-w-3xl text-2xl leading-snug font-semibold tracking-tight lg:text-4xl">
						{BRANDING.login.headline}
					</h1>

					<p class="mt-4 max-w-xl text-sm leading-relaxed text-white/80 lg:text-base">
						{BRANDING.description}
					</p>

					<div class="mt-8 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-7">
						<button
							aria-label={$i18n.t('Get started')}
							class="group relative z-20 inline-flex h-11 min-w-[220px] max-w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-[#D96B27] to-[#E68342] px-5 text-sm font-medium text-white shadow-lg shadow-[#D96B27]/30 transition hover:brightness-105 focus:ring-2 focus:ring-[#F2A068]/60 focus:outline-hidden"
							on:click={() => {
								getStartedHandler();
							}}
						>
							{$i18n.t('Get started')}
							<svg
								class="h-4 w-4 shrink-0 rtl:rotate-180 transition group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.75"
								aria-hidden="true"
							>
								<path stroke-linecap="round" stroke-linejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
							</svg>
						</button>
					</div>
				</div>
			</div>
		</div>
	</div>
{/if}
