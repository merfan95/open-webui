<script lang="ts">
	import { applyTetherToken } from '$lib/utils/tether';

	import DOMPurify from 'dompurify';
	import MfaChallengeForm from '$lib/components/auth/MfaChallenge.svelte';
	import { mfaRequest, type MfaChallenge } from '$lib/apis/auths/mfa';
	let mfaChallenge: MfaChallenge | null = null;
	let pendingApproval = false;
	import { marked } from 'marked';

	import { toast } from 'svelte-sonner';

	import { onMount, getContext } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';

	import { getBackendConfig } from '$lib/apis';
	import {
		ldapUserSignIn,
		getSessionUser,
		userSignIn,
		userSignUp,
		updateUserTimezone
	} from '$lib/apis/auths';

	import { BRANDING } from '$lib/branding';
	import { WEBUI_BASE_URL } from '$lib/constants';
	import { WEBUI_NAME, config, user, socket } from '$lib/stores';

	import { generateInitialsImage, getUserTimezone } from '$lib/utils';

	import Spinner from '$lib/components/common/Spinner.svelte';
	import OnBoarding from '$lib/components/OnBoarding.svelte';
	import SensitiveInput from '$lib/components/common/SensitiveInput.svelte';

	const i18n = getContext('i18n');

	let loaded = false;

	let mode = $config?.features.enable_ldap ? 'ldap' : 'signin';

	let form = null;

	let name = '';
	let email = '';
	let password = '';
	let confirmPassword = '';

	let ldapUsername = '';

	let submitting = false;

	$: brandInfo = {
		...BRANDING,
		...($config?.branding ?? {}),
		assets: { ...BRANDING.assets, ...($config?.branding?.assets ?? {}) },
		login: { ...BRANDING.login, ...($config?.branding?.login ?? {}) }
	};

	const labelClass = 'mb-1.5 block text-xs font-medium text-base-700 dark:text-base-300';
	const inputClass =
		'h-11 w-full rounded-xl border border-base-200/90 bg-base-50/70 px-3.5 text-sm text-base-800 outline-hidden transition-all placeholder:text-base-400 focus:border-[var(--brand-primary)] focus:bg-white focus:ring-2 focus:ring-[var(--brand-ring)] dark:border-white/10 dark:bg-white/[0.04] dark:text-base-100 dark:placeholder:text-base-600 dark:focus:bg-white/[0.06]';
	const passwordOuterClass =
		'flex flex-1 h-11 items-center rounded-xl border border-base-200/90 bg-base-50/70 px-3.5 transition-all focus-within:border-[var(--brand-primary)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--brand-ring)] dark:border-white/10 dark:bg-white/[0.04] dark:focus-within:bg-white/[0.06]';
	const passwordInputClass =
		'w-full bg-transparent text-sm text-base-800 outline-hidden placeholder:text-base-400 dark:text-base-100 dark:placeholder:text-base-600';
	const primaryButtonClass =
		'flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D96B27] to-[#E68342] px-4 text-sm font-medium text-white shadow-md shadow-[#D96B27]/25 transition-all hover:brightness-105 active:scale-[0.99] aria-disabled:opacity-60';
	const secondaryButtonClass =
		'flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-base-200/90 bg-white/80 px-3.5 text-xs font-medium text-base-700 transition-all hover:border-[var(--brand-primary-border)] hover:bg-[var(--brand-primary-soft)] hover:text-base-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-base-200 dark:hover:border-[var(--brand-primary-border)] dark:hover:bg-[var(--brand-primary-soft)]';
	const linkClass =
		'font-medium text-[var(--brand-primary-text)] transition-colors hover:underline';

	const setSessionUser = async (sessionUser, redirectPath: string | null = null) => {
		if (sessionUser) {
			if (sessionUser.next_step === 'pending') {
				pendingApproval = true;
				return;
			}
			if (sessionUser.challenge_token) {
				mfaChallenge = sessionUser;
				password = '';
				confirmPassword = '';
				return;
			}
			if (window.tether && sessionUser.token) {
				try {
					const access = await window.tether.signedIn(sessionUser.token);
					sessionUser = { ...sessionUser, token: access.token, expires_at: access.expiresAt };
					await applyTetherToken(access);
				} catch (error) {
					toast.error(String(error));
					return;
				}
			}
			toast.success($i18n.t(`You're now logged in.`));
			if (sessionUser.token) {
				localStorage.token = sessionUser.token;
			}
			$socket.emit('user-join', { auth: { token: sessionUser.token } });
			await user.set(sessionUser);
			await config.set(await getBackendConfig());

			// Update user timezone
			const timezone = getUserTimezone();
			if (sessionUser.token && timezone) {
				updateUserTimezone(sessionUser.token, timezone);
			}

			if (!redirectPath) {
				redirectPath =
					sessionStorage.getItem('auth:continue') || $page.url.searchParams.get('redirect') || '/';
			}

			await goto(redirectPath);
			localStorage.removeItem('redirectPath');
		}
	};

	const signInHandler = async () => {
		const sessionUser = await userSignIn(email, password).catch((error) => {
			toast.error(`${error}`);
			return null;
		});

		await setSessionUser(sessionUser);
	};

	const signUpHandler = async () => {
		if ($config?.features?.enable_signup_password_confirmation) {
			if (password !== confirmPassword) {
				toast.error($i18n.t('Passwords do not match.'));
				return;
			}
		}

		const sessionUser = await userSignUp(name, email, password, generateInitialsImage(name)).catch(
			(error) => {
				toast.error(`${error}`);
				return null;
			}
		);

		await setSessionUser(sessionUser);
	};

	const ldapSignInHandler = async () => {
		const sessionUser = await ldapUserSignIn(ldapUsername, password).catch((error) => {
			toast.error(`${error}`);
			return null;
		});
		await setSessionUser(sessionUser);
	};

	const submitHandler = async () => {
		if (submitting) {
			return;
		}

		submitting = true;
		try {
			if (mode === 'ldap') {
				await ldapSignInHandler();
			} else if (mode === 'signin') {
				await signInHandler();
			} else {
				await signUpHandler();
			}
		} finally {
			submitting = false;
		}
	};

	const oauthCallbackHandler = async () => {
		function getCookie(name) {
			const match = document.cookie.match(
				new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + '=([^;]*)')
			);
			return match ? decodeURIComponent(match[1]) : null;
		}

		const token = getCookie('token');
		if (!token) {
			return;
		}

		const sessionUser = await getSessionUser(token).catch((error) => {
			toast.error(`${error}`);
			return null;
		});

		if (!sessionUser) {
			return;
		}

		localStorage.token = token;
		await setSessionUser(
			sessionUser,
			sessionStorage.getItem('auth:continue') || localStorage.getItem('redirectPath') || null
		);
	};

	let onboarding = false;

	onMount(async () => {
		const redirectPath = $page.url.searchParams.get('redirect');
		const logout = $page.url.searchParams.get('state') === 'logout';

		if ($user && !logout) {
			goto(redirectPath || '/');
		} else {
			if (redirectPath) {
				localStorage.setItem('redirectPath', redirectPath);
			}
		}

		const error = $page.url.searchParams.get('error');
		if (error) {
			toast.error(error);
		}

		if ($page.url.searchParams.has('mfa')) {
			localStorage.removeItem('token');
			try {
				mfaChallenge = await mfaRequest('challenge');
			} catch (error) {
				toast.error(error instanceof Error ? error.message : String(error));
			}
			loaded = true;
			return;
		}
		if ($page.url.searchParams.has('pending')) {
			pendingApproval = true;
			loaded = true;
			return;
		}
		if (!logout) await oauthCallbackHandler();
		form = $page.url.searchParams.get('form');

		if ($config?.oauth?.auto_redirect && !logout && !form && !error) {
			const providers = Object.keys($config?.oauth?.providers ?? {});
			if (
				providers.length === 1 &&
				$config?.features?.auth !== false &&
				$config?.features?.enable_login_form === false &&
				!$config?.features?.enable_ldap &&
				!$config?.features?.auth_trusted_header &&
				!$config?.onboarding &&
				!localStorage.token &&
				!document.cookie.split('; ').some((c) => c.startsWith('token='))
			) {
				window.location.href = `${WEBUI_BASE_URL}/oauth/${providers[0]}/login`;
				return;
			}
		}

		loaded = true;

		if (($config?.features?.auth_trusted_header ?? false) || $config?.features?.auth === false) {
			await signInHandler();
		} else {
			onboarding = $config?.onboarding ?? false;
		}
	});
</script>

<svelte:head>
	<title>{`${$WEBUI_NAME}`}</title>
</svelte:head>

<OnBoarding
	bind:show={onboarding}
	getStartedHandler={() => {
		onboarding = false;
		mode = $config?.features.enable_ldap ? 'ldap' : 'signup';
	}}
/>

<div class="relative w-full h-dvh overflow-hidden" id="auth-page">
	<div id="main-content" tabindex="-1" class="sr-only left-0 top-0"></div>

	<!-- Warm multi-tone ambient canvas -->
	<div
		class="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#FFF6EE] via-[#FCF8F4] to-[#FFE9D6] dark:from-[#120E0B] dark:via-[#161210] dark:to-[#21150D]"
	></div>
	<div
		class="pointer-events-none absolute -top-36 -start-28 h-[32rem] w-[32rem] rounded-full bg-[#F69D5E]/28 blur-3xl dark:bg-[#D96B27]/18"
	></div>
	<div
		class="pointer-events-none absolute -bottom-36 -end-24 h-[34rem] w-[34rem] rounded-full bg-[#FBC37A]/28 blur-3xl dark:bg-[#EA8E4B]/14"
	></div>
	<div
		class="pointer-events-none absolute top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 h-[22rem] w-[22rem] rounded-full bg-[#FF8B5C]/10 blur-3xl dark:bg-[#D96B27]/10"
	></div>
	<div
		class="pointer-events-none absolute inset-0 opacity-[0.28] dark:opacity-[0.12]"
		style="background-image: radial-gradient(rgba(217, 107, 39, 0.16) 1px, transparent 1px); background-size: 28px 28px;"
	></div>

	<div class="w-full absolute top-0 left-0 right-0 h-8 drag-region"></div>

	{#if loaded && !onboarding}
		<div
			class="fixed inset-0 h-dvh overflow-y-auto bg-transparent w-full z-50 text-base-900 dark:text-base-100"
			id="auth-container"
		>
			<div class="min-h-full w-full p-4 sm:p-6 lg:p-10 flex flex-col items-center justify-center">
				{#if mfaChallenge}
					<div
						class="my-auto mx-auto w-full sm:max-w-md rounded-[2rem] border border-[#EBD6C3]/80 bg-white/95 p-7 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-[#1E1814]/95"
					>
						<MfaChallengeForm
							challenge={mfaChallenge}
							onComplete={setSessionUser}
							onCancel={() => {
								mfaChallenge = null;
								window.location.href = '/auth?state=logout&form=signin';
							}}
						/>
					</div>
				{:else if pendingApproval}
					<div
						class="my-auto mx-auto max-w-md rounded-[2rem] border border-[#EBD6C3]/80 bg-white/95 p-8 text-center shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-[#1E1814]/95"
					>
						<img
							id="logo"
							crossorigin="anonymous"
							src="{WEBUI_BASE_URL}{brandInfo.assets.logo}"
							class="mx-auto mb-4 size-14 rounded-2xl shadow-md"
							alt={$WEBUI_NAME}
						/>
						<p class="text-sm text-base-600 dark:text-base-300">
							{$i18n.t('Your account is awaiting administrator approval.')}
						</p>
					</div>
				{:else if ($config?.features.auth_trusted_header ?? false) || $config?.features.auth === false}
					<div
						class="my-auto flex items-center justify-center gap-2.5 rounded-2xl border border-[#EBD6C3]/80 bg-white/90 px-6 py-4 text-sm text-base-700 shadow-lg backdrop-blur-md dark:border-white/10 dark:bg-[#1E1814]/90 dark:text-base-200"
					>
						{$i18n.t('Signing in to {{WEBUI_NAME}}', { WEBUI_NAME: $WEBUI_NAME })}
						<Spinner className="size-4" />
					</div>
				{:else}
					<div
						id="auth-login-card"
						class="my-auto w-full max-w-[54rem] grid grid-cols-1 lg:grid-cols-12 rounded-[2rem] overflow-hidden border border-[#EAD5C2]/90 bg-white/92 shadow-[0_28px_80px_-18px_rgba(185,82,20,0.22)] ring-1 ring-white/60 backdrop-blur-xl dark:border-white/10 dark:bg-[#1C1612]/95 dark:ring-white/5 dark:shadow-[0_28px_80px_-18px_rgba(0,0,0,0.75)]"
					>
						<!-- Visual Art Showcase Column (Minimal text, expressive geometry & warmth) -->
						<div
							class="relative lg:col-span-5 flex flex-col items-center justify-between p-8 sm:p-10 text-white bg-gradient-to-br from-[#B54713] via-[#D96B27] to-[#F39B53] overflow-hidden min-h-[15rem] lg:min-h-[32rem]"
						>
							<!-- Warm ambient light flares -->
							<div
								class="pointer-events-none absolute -top-24 -end-20 size-72 rounded-full bg-[#FFE2BA]/30 blur-3xl"
							></div>
							<div
								class="pointer-events-none absolute -bottom-24 -start-20 size-72 rounded-full bg-[#FF7A45]/35 blur-3xl"
							></div>
							<div
								class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.18),transparent_55%)]"
							></div>

							<!-- Subtle orbital rings SVG -->
							<svg
								class="pointer-events-none absolute inset-0 h-full w-full opacity-30"
								viewBox="0 0 400 500"
								fill="none"
								aria-hidden="true"
							>
								<circle cx="200" cy="240" r="115" stroke="white" stroke-opacity="0.45" stroke-width="1" />
								<circle
									cx="200"
									cy="240"
									r="165"
									stroke="white"
									stroke-opacity="0.25"
									stroke-width="1"
									stroke-dasharray="5 7"
								/>
								<circle cx="200" cy="240" r="220" stroke="white" stroke-opacity="0.14" stroke-width="1" />
								<circle cx="112" cy="162" r="4" fill="#FFE6CC" fill-opacity="0.85" />
								<circle cx="305" cy="296" r="5" fill="#FFF4E6" fill-opacity="0.7" />
							</svg>

							<!-- Top subtle glass pill -->
							<div class="relative z-10 flex w-full items-center justify-between">
								<span
									class="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[0.7rem] font-medium text-white/95 backdrop-blur-md"
								>
									<span class="size-1.5 rounded-full bg-[#FFE3C2]"></span>
									{brandInfo.login.badge}
								</span>
								<div class="flex items-center gap-1.5" aria-hidden="true">
									<span class="size-2 rounded-full bg-white/40"></span>
									<span class="size-2 rounded-full bg-white/75"></span>
								</div>
							</div>

							<!-- Center sculpted brand medallion + abstract wave glass -->
							<div class="relative z-10 my-auto flex flex-col items-center text-center py-6">
								<div class="relative flex items-center justify-center">
									<div
										class="absolute -inset-4 rounded-[2rem] bg-white/20 blur-xl"
										aria-hidden="true"
									></div>
									<div
										class="relative flex size-22 items-center justify-center rounded-[1.75rem] border border-white/45 bg-white/95 p-3 shadow-[0_18px_40px_-10px_rgba(92,31,4,0.38)]"
									>
										<img
											id="logo"
											crossorigin="anonymous"
											src="{WEBUI_BASE_URL}{brandInfo.assets.logo}"
											class="size-full rounded-2xl object-contain"
											alt={$WEBUI_NAME}
										/>
									</div>
								</div>

								<h2 class="mt-6 text-lg sm:text-xl font-bold tracking-tight text-white drop-shadow-xs">
									{$WEBUI_NAME}
								</h2>
								<p class="mt-1 text-xs font-medium text-white/85">
									{brandInfo.tagline}
								</p>

								<!-- Purely visual glassmorphic conversation wave motif -->
								<div
									class="mt-6 hidden lg:flex items-center gap-2 rounded-2xl border border-white/20 bg-white/12 px-4 py-2.5 backdrop-blur-md"
									aria-hidden="true"
								>
									<span class="size-2 rounded-full bg-[#FFE2C4]"></span>
									<span class="h-1.5 w-10 rounded-full bg-white/70"></span>
									<span class="h-1.5 w-6 rounded-full bg-white/40"></span>
									<span class="h-1.5 w-14 rounded-full bg-white/85"></span>
								</div>
							</div>

							<!-- Bottom decorative color bar -->
							<div class="relative z-10 flex w-full items-center justify-center gap-2" aria-hidden="true">
								<span class="h-1 w-8 rounded-full bg-white/80"></span>
								<span class="h-1 w-3 rounded-full bg-white/45"></span>
								<span class="h-1 w-1.5 rounded-full bg-white/30"></span>
							</div>
						</div>

						<!-- Clean Airy Form Column -->
						<div class="lg:col-span-7 flex flex-col justify-between p-7 sm:p-10 lg:p-12">
							<div class="my-auto w-full max-w-sm mx-auto">
								<form
									class="flex flex-col"
									on:submit={(e) => {
										e.preventDefault();
										submitHandler();
									}}
								>
									<div>
										<div
											class="mb-3 h-1 w-9 rounded-full bg-gradient-to-r from-[#D96B27] to-[#F39C54]"
											aria-hidden="true"
										></div>
										<h1 class="text-xl sm:text-2xl font-bold tracking-tight text-base-900 dark:text-base-50">
											{#if $config?.onboarding ?? false}
												{$i18n.t('Get started')}
											{:else if mode === 'ldap'}
												{$i18n.t('Sign in')}
											{:else if mode === 'signin'}
												{$i18n.t('Sign in')}
											{:else}
												{$i18n.t('Create Account')}
											{/if}
										</h1>

										{#if $config?.onboarding ?? false}
											<p class="mt-1.5 text-xs text-base-500 dark:text-base-400">
												{brandInfo.login.subheadline}
											</p>
										{/if}
									</div>

									{#if $config?.features.enable_login_form || $config?.features.enable_ldap || form}
										<div class="mt-6 flex flex-col gap-4">
											{#if mode === 'signup'}
												<div>
													<label for="name" class={labelClass}>{$i18n.t('Name')}</label>
													<input
														bind:value={name}
														type="text"
														id="name"
														class={inputClass}
														autocomplete="name"
														placeholder={$i18n.t('Enter Your Full Name')}
														required
													/>
												</div>
											{/if}

											{#if mode === 'ldap'}
												<div>
													<label for="username" class={labelClass}>{$i18n.t('Username')}</label>
													<input
														bind:value={ldapUsername}
														type="text"
														class={inputClass}
														autocomplete="username"
														name="username"
														id="username"
														placeholder={$i18n.t('Enter Your Username')}
														required
													/>
												</div>
											{:else}
												<div>
													<label for="email" class={labelClass}>{$i18n.t('Email')}</label>
													<input
														bind:value={email}
														type="text"
														inputmode="email"
														autocapitalize="off"
														autocorrect="off"
														spellcheck="false"
														id="email"
														class={inputClass}
														autocomplete="email"
														name="email"
														placeholder={$i18n.t('Enter Your Email')}
														required
													/>
												</div>
											{/if}

											<div>
												<label for="password" class={labelClass}>{$i18n.t('Password')}</label>
												<SensitiveInput
													variant="plain"
													outerClassName={passwordOuterClass}
													inputClassName={passwordInputClass}
													bind:value={password}
													type="password"
													id="password"
													placeholder={$i18n.t('Enter Your Password')}
													autocomplete={mode === 'signup' ? 'new-password' : 'current-password'}
													name="password"
													screenReader={false}
													required
												/>
											</div>

											{#if mode === 'signup' && $config?.features?.enable_signup_password_confirmation}
												<div>
													<label for="confirm-password" class={labelClass}
														>{$i18n.t('Confirm Password')}</label
													>
													<SensitiveInput
														variant="plain"
														outerClassName={passwordOuterClass}
														inputClassName={passwordInputClass}
														bind:value={confirmPassword}
														type="password"
														id="confirm-password"
														placeholder={$i18n.t('Confirm Your Password')}
														autocomplete="new-password"
														name="confirm-password"
														screenReader={false}
														required
													/>
												</div>
											{/if}
										</div>

										<button
											class="mt-6 {primaryButtonClass}"
											type="submit"
											aria-disabled={submitting}
										>
											{#if mode === 'ldap'}
												{$i18n.t('Authenticate')}
											{:else if mode === 'signin'}
												{$i18n.t('Sign in')}
											{:else if $config?.onboarding ?? false}
												{$i18n.t('Create Admin Account')}
											{:else}
												{$i18n.t('Create Account')}
											{/if}

											{#if submitting}
												<Spinner className="size-4" />
											{/if}
										</button>
									{/if}
								</form>

								{#if Object.keys($config?.oauth?.providers ?? {}).length > 0}
									{#if $config?.features.enable_login_form || $config?.features.enable_ldap || form}
										<div
											class="my-5 flex items-center gap-3 text-xs text-base-400 dark:text-base-500"
										>
											<hr class="flex-1 h-px border-0 bg-base-200/80 dark:bg-white/10" />
											{$i18n.t('or')}
											<hr class="flex-1 h-px border-0 bg-base-200/80 dark:bg-white/10" />
										</div>
									{:else}
										<div class="mt-6"></div>
									{/if}
									<div class="flex flex-col gap-2">
										{#if $config?.oauth?.providers?.google}
											<button
												class={secondaryButtonClass}
												on:click={() => {
													window.location.href = `${WEBUI_BASE_URL}/oauth/google/login`;
												}}
											>
												<svg
													xmlns="http://www.w3.org/2000/svg"
													viewBox="0 0 48 48"
													class="size-4 shrink-0"
													aria-hidden="true"
												>
													<path
														fill="#EA4335"
														d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
													/><path
														fill="#4285F4"
														d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
													/><path
														fill="#FBBC05"
														d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
													/><path
														fill="#34A853"
														d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
													/><path fill="none" d="M0 0h48v48H0z" />
												</svg>
												<span>{$i18n.t('Continue with {{provider}}', { provider: 'Google' })}</span>
											</button>
										{/if}
										{#if $config?.oauth?.providers?.microsoft}
											<button
												class={secondaryButtonClass}
												on:click={() => {
													window.location.href = `${WEBUI_BASE_URL}/oauth/microsoft/login`;
												}}
											>
												<svg
													xmlns="http://www.w3.org/2000/svg"
													viewBox="0 0 21 21"
													class="size-4 shrink-0"
													aria-hidden="true"
												>
													<rect x="1" y="1" width="9" height="9" fill="#f25022" /><rect
														x="1"
														y="11"
														width="9"
														height="9"
														fill="#00a4ef"
													/><rect x="11" y="1" width="9" height="9" fill="#7fba00" /><rect
														x="11"
														y="11"
														width="9"
														height="9"
														fill="#ffb900"
													/>
												</svg>
												<span>{$i18n.t('Continue with {{provider}}', { provider: 'Microsoft' })}</span
												>
											</button>
										{/if}
										{#if $config?.oauth?.providers?.github}
											<button
												class={secondaryButtonClass}
												on:click={() => {
													window.location.href = `${WEBUI_BASE_URL}/oauth/github/login`;
												}}
											>
												<svg
													xmlns="http://www.w3.org/2000/svg"
													viewBox="0 0 24 24"
													class="size-4 shrink-0"
													aria-hidden="true"
												>
													<path
														fill="currentColor"
														d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.92 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57C20.565 21.795 24 17.31 24 12c0-6.63-5.37-12-12-12z"
													/>
												</svg>
												<span>{$i18n.t('Continue with {{provider}}', { provider: 'GitHub' })}</span>
											</button>
										{/if}
										{#if $config?.oauth?.providers?.oidc}
											<button
												class={secondaryButtonClass}
												on:click={() => {
													window.location.href = `${WEBUI_BASE_URL}/oauth/oidc/login`;
												}}
											>
												<svg
													xmlns="http://www.w3.org/2000/svg"
													fill="none"
													viewBox="0 0 24 24"
													stroke-width="1.5"
													stroke="currentColor"
													class="size-4 shrink-0"
													aria-hidden="true"
												>
													<path
														stroke-linecap="round"
														stroke-linejoin="round"
														d="M15.75 5.25a3 3 0 0 1 3 3m3 0a6 6 0 0 1-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1 1 21.75 8.25Z"
													/>
												</svg>

												<span
													>{$i18n.t('Continue with {{provider}}', {
														provider: $config?.oauth?.providers?.oidc ?? 'SSO'
													})}</span
												>
											</button>
										{/if}
										{#if $config?.oauth?.providers?.feishu}
											<button
												class={secondaryButtonClass}
												on:click={() => {
													window.location.href = `${WEBUI_BASE_URL}/oauth/feishu/login`;
												}}
											>
												<span>{$i18n.t('Continue with {{provider}}', { provider: 'Feishu' })}</span>
											</button>
										{/if}
									</div>
								{/if}

								<div
									class="mt-5 flex flex-col items-center gap-2 text-xs text-base-500 dark:text-base-400"
								>
									{#if ($config?.features.enable_login_form || $config?.features.enable_ldap || form) && mode !== 'ldap' && $config?.features.enable_signup && !($config?.onboarding ?? false)}
										<div class="flex items-center gap-1.5">
											<span>
												{mode === 'signin'
													? $i18n.t("Don't have an account?")
													: $i18n.t('Already have an account?')}
											</span>
											<button
												class={linkClass}
												type="button"
												on:click={() => {
													mode = mode === 'signin' ? 'signup' : 'signin';
												}}
											>
												{mode === 'signin' ? $i18n.t('Sign up') : $i18n.t('Sign in')}
											</button>
										</div>
									{/if}

									{#if $config?.features.enable_ldap && $config?.features.enable_login_form}
										<button
											class={linkClass}
											type="button"
											on:click={() => {
												if (mode === 'ldap')
													mode = ($config?.onboarding ?? false) ? 'signup' : 'signin';
												else mode = 'ldap';
											}}
										>
											{mode === 'ldap'
												? $i18n.t('Continue with Email')
												: $i18n.t('Continue with LDAP')}
										</button>
									{/if}
								</div>
							</div>

							<div class="mt-8 pt-4 border-t border-base-100 dark:border-white/5 text-center">
								<p class="text-[0.6875rem] text-base-400 dark:text-base-500">
									{brandInfo.login.footerText}
								</p>
								{#if $config?.metadata?.login_footer}
									<div class="mt-1.5 text-[0.6875rem] text-base-500 dark:text-base-400 marked">
										{@html DOMPurify.sanitize(marked($config?.metadata?.login_footer))}
									</div>
								{/if}
							</div>
						</div>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
