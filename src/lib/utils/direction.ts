import type { Placement as TippyPlacement } from 'tippy.js';

export type HorizontalSide = 'left' | 'right';
export type LogicalHorizontalSide = HorizontalSide | 'inline-start' | 'inline-end';
export type TooltipPlacement = TippyPlacement | 'inline-start' | 'inline-end';

const RTL_LANGUAGES = new Set([
	'ar',
	'ar-bh',
	'fa',
	'fa-ir',
	'he',
	'he-il',
	'ug',
	'ug-cn',
	'ur',
	'ur-pk'
]);

export const getLanguageDirection = (lang?: string): 'rtl' | 'ltr' => {
	if (!lang) return 'rtl';
	const lower = lang.toLowerCase();
	const base = lower.split('-')[0];
	return RTL_LANGUAGES.has(lower) || RTL_LANGUAGES.has(base) ? 'rtl' : 'ltr';
};

export const isRtlDocument = (lang?: string): boolean => {
	if (typeof document !== 'undefined') {
		const dir = document.documentElement.getAttribute('dir');
		if (dir === 'rtl') return true;
		if (dir === 'ltr') return false;
	}
	return getLanguageDirection(lang) === 'rtl';
};

export const getDocumentDirection = (lang?: string): 'rtl' | 'ltr' =>
	isRtlDocument(lang) ? 'rtl' : 'ltr';

/**
 * Resolves logical horizontal sides ('inline-start' / 'inline-end') into
 * physical Popper/bits-ui sides ('left' / 'right'). Explicit 'left'/'right'
 * values are returned unchanged to avoid double-flipping callers that already
 * compute direction-aware sides.
 */
export const resolveHorizontalSide = <T extends string>(
	side: T,
	rtl: boolean = isRtlDocument()
): Exclude<T, 'inline-start' | 'inline-end'> | HorizontalSide => {
	if (side === 'inline-start') return rtl ? 'right' : 'left';
	if (side === 'inline-end') return rtl ? 'left' : 'right';
	return side as Exclude<T, 'inline-start' | 'inline-end'>;
};

/**
 * Normalizes Tippy/Popper v2 placements for RTL documents:
 * - 'inline-start' / 'inline-end' resolve to 'right' / 'left' in RTL.
 * - Popper v2 treats '-start' as left-edge and '-end' as right-edge even in RTL,
 *   so top/bottom '-start' and '-end' variations flip in RTL to stay aligned to
 *   inline-start / inline-end.
 */
export const resolveTooltipPlacement = (
	placement: TooltipPlacement = 'top',
	rtl: boolean = isRtlDocument()
): TippyPlacement => {
	if (placement === 'inline-start') return rtl ? 'right' : 'left';
	if (placement === 'inline-end') return rtl ? 'left' : 'right';
	if (!rtl) return placement;

	if (placement === 'top-start') return 'top-end';
	if (placement === 'top-end') return 'top-start';
	if (placement === 'bottom-start') return 'bottom-end';
	if (placement === 'bottom-end') return 'bottom-start';
	return placement;
};

/**
 * Mirrors horizontal Svelte fly transition offsets in RTL so forward/back menu
 * slides move along the reading direction.
 */
export const flyX = (offset: number, rtl: boolean = isRtlDocument()): number =>
	rtl ? -offset : offset;
