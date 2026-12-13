import brandingJson from '../../branding.json';

export interface StarterPromptConfig {
	id?: string;
	accent?: 'orange' | 'amber' | 'teal' | 'indigo';
	title: string[];
	content: string;
}

export interface BrandingConfig {
	name: string;
	shortName: string;
	tagline: string;
	description: string;
	copyrightHolder: string;
	website: string;
	assets: {
		favicon: string;
		faviconSvg: string;
		logo: string;
		splash: string;
		splashDark: string;
	};
	colors: {
		primary: string;
		primaryHover: string;
		primaryActive: string;
		primaryLight: string;
		primaryText: string;
		primarySoft: string;
		primarySoftHover: string;
		primaryBorder: string;
		primaryRing: string;
		primaryTextOnBrand: string;
		darkPrimary: string;
		darkPrimaryHover: string;
		darkPrimaryActive: string;
		darkPrimaryText: string;
		darkPrimarySoft: string;
		darkPrimarySoftHover: string;
		darkPrimaryBorder: string;
		darkPrimaryRing: string;
		darkPrimaryTextOnBrand: string;
		themeColorLight: string;
		themeColorDark: string;
	};
	login: {
		badge: string;
		headline: string;
		subheadline: string;
		highlights: string[];
		footerText: string;
	};
	chat: {
		welcomeBadge: string;
		welcomeSubtitle: string;
		starterPrompts: StarterPromptConfig[];
	};
}

export const BRANDING: BrandingConfig = brandingJson as BrandingConfig;

export function applyBrandingStyles(isDark?: boolean): void {
	if (typeof document === 'undefined') return;
	const root = document.documentElement;
	const dark = isDark ?? root.classList.contains('dark');
	const c = BRANDING.colors;

	root.style.setProperty('--brand-primary', dark ? c.darkPrimary : c.primary);
	root.style.setProperty('--brand-primary-hover', dark ? c.darkPrimaryHover : c.primaryHover);
	root.style.setProperty('--brand-primary-active', dark ? c.darkPrimaryActive : c.primaryActive);
	root.style.setProperty('--brand-primary-light', c.primaryLight);
	root.style.setProperty('--brand-primary-text', dark ? c.darkPrimaryText : c.primaryText);
	root.style.setProperty('--brand-primary-soft', dark ? c.darkPrimarySoft : c.primarySoft);
	root.style.setProperty(
		'--brand-primary-soft-hover',
		dark ? c.darkPrimarySoftHover : c.primarySoftHover
	);
	root.style.setProperty('--brand-primary-border', dark ? c.darkPrimaryBorder : c.primaryBorder);
	root.style.setProperty('--brand-ring', dark ? c.darkPrimaryRing : c.primaryRing);
	root.style.setProperty(
		'--brand-on-primary',
		dark ? c.darkPrimaryTextOnBrand : c.primaryTextOnBrand
	);
}
