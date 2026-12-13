<script lang="ts">
	import { getVersionUpdates } from '$lib/apis';
	import { getOllamaVersion } from '$lib/apis/ollama';
	import { BRANDING } from '$lib/branding';
	import { WEBUI_BASE_URL, WEBUI_BUILD_CHANNEL, WEBUI_VERSION } from '$lib/constants';
	import { WEBUI_NAME, config, settings, showChangelog } from '$lib/stores';
	import { compareVersion } from '$lib/utils';
	import { onMount, getContext } from 'svelte';

	import BuildVersion from '$lib/components/common/BuildVersion.svelte';
	import UserSettingRow from './UserSettingRow.svelte';
	import UserSettingSection from './UserSettingSection.svelte';
	import NightSky from './About/NightSky.svelte';

	const i18n: any = getContext('i18n');

	let ollamaVersion = '';

	// Easter egg: five quick clicks on the logo let night fall.
	let night = false;
	const launch = () => {
		night =
			!!$config?.features?.enable_easter_eggs &&
			!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	};

	let updateAvailable = null;
	let version = {
		current: '',
		latest: ''
	};

	const licenses = [
		...APP_LICENSES,
		{
			name: 'Twemoji',
			version: '',
			license: 'CC-BY-4.0',
			url: 'https://github.com/jdecked/twemoji'
		},
		{ name: 'Inter', version: '', license: 'OFL-1.1', url: 'https://github.com/rsms/inter' },
		{
			name: 'Arad',
			version: '2.000',
			license: 'OFL-1.1',
			url: 'https://github.com/MohamadDarvishi/Arad'
		}
	].sort((a, b) => a.name.replace('@', '').localeCompare(b.name.replace('@', '')));

	const actionButtonClass =
		'text-xs text-base-500 transition-colors hover:text-base-900 dark:text-base-500 dark:hover:text-base-0';

	const checkForVersionUpdates = async () => {
		updateAvailable = null;
		version = await getVersionUpdates(localStorage.token).catch((error) => {
			return {
				current: WEBUI_VERSION,
				latest: null
			};
		});

		updateAvailable = compareVersion(version.latest, version.current);
	};

	onMount(async () => {
		ollamaVersion = await getOllamaVersion(localStorage.token).catch((error) => {
			return '';
		});

		if (WEBUI_BUILD_CHANNEL === 'main' && $config?.features?.enable_version_update_check) {
			checkForVersionUpdates();
		}
	});
</script>

<div id="tab-about" class="relative flex flex-col h-full justify-between text-sm">
	<div class="flex-1 min-h-0 overflow-y-auto scrollbar-hover pe-1.5">
		<UserSettingSection title={$i18n.t('settings.personal.about.title')} first>
			<UserSettingRow>
				<div slot="label" class="flex flex-col gap-1 text-xs text-base-800 dark:text-base-200">
					<div class="font-medium">
						{`${$WEBUI_NAME} ${$i18n.t('settings.personal.about.sections.version.title')}`}
					</div>
					<div
						class="flex flex-wrap {($settings?.highContrastMode ?? false)
							? 'items-center'
							: ''} gap-1 text-base-500 dark:text-base-400"
					>
						<BuildVersion />
					</div>
				</div>

				<div class="flex items-center gap-3">
					<button
						class={actionButtonClass}
						on:click={() => {
							showChangelog.set(true);
						}}
					>
						{$i18n.t('settings.personal.about.seeWhatSNew.label')}
					</button>
				</div>
			</UserSettingRow>

			<div class="text-xs text-base-600 dark:text-base-400">
				{BRANDING.description}
			</div>
		</UserSettingSection>

		{#if ollamaVersion}
			<UserSettingSection title={$i18n.t('settings.personal.about.sections.ollamaVersion.title')}>
				<div class="text-xs text-base-600 dark:text-base-400">
					{ollamaVersion ?? 'N/A'}
				</div>
			</UserSettingSection>
		{/if}

		<UserSettingSection>
			<details class="text-xs text-base-400 dark:text-base-600">
				<summary
					class="w-fit cursor-pointer list-none hover:text-base-500 [&::-webkit-details-marker]:hidden"
				>
					{$i18n.t('Third-party notices')}
				</summary>
				<div class="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px]">
					{#each licenses as { name, version, license, url }}
						<a class="hover:text-base-500" href={url} target="_blank"
							>{name}{version ? ` ${version}` : ''}{license ? ` · ${license}` : ''}</a
						>
					{/each}
				</div>
			</details>

			<div class="text-xs text-base-500 dark:text-base-400">
				{$i18n.t('Copyright (c)')}
				{new Date().getFullYear()}
				<span class="font-medium text-base-700 dark:text-base-200">{BRANDING.copyrightHolder}</span>
				— {$i18n.t('All rights reserved.')}
			</div>

			<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_noninteractive_element_interactions -->
			<img
				src="{WEBUI_BASE_URL}{BRANDING.assets.logo}"
				alt={$WEBUI_NAME}
				class="relative z-[2] mt-8 -ms-1 size-10 rounded-xl opacity-80 {night ? 'glow' : ''}"
				on:click={(e) => e.detail === 5 && launch()}
			/>
		</UserSettingSection>
	</div>

	{#if night}
		<NightSky onDone={() => (night = false)} />
	{/if}
</div>

<style>
	/* The mark glows while night falls. */
	.glow {
		animation: glow 4s ease-in-out;
	}

	@keyframes glow {
		25%,
		75% {
			opacity: 0.9;
		}
	}
</style>
