import fs from 'node:fs';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import { resolveBuildInfo } from './scripts/build-info.js';
import { resolveThirdPartyNotices } from './scripts/third-party-notices.js';

import { viteStaticCopy } from 'vite-plugin-static-copy';

function svelteStyleCacheFallback(): Plugin {
	let server: ViteDevServer | undefined;
	const inFlight = new Set<string>();

	return {
		name: 'svelte-style-cache-fallback',
		apply: 'serve',
		configureServer(devServer) {
			server = devServer;
		},
		async load(id, opts) {
			if (!server) return;
			const qIdx = id.indexOf('?');
			if (qIdx === -1) return;
			const filename = id.slice(0, qIdx);
			if (!filename.endsWith('.svelte')) return;
			const params = new URLSearchParams(id.slice(qIdx + 1));
			if (
				!params.has('svelte') ||
				params.get('type') !== 'style' ||
				params.has('raw') ||
				params.has('direct')
			) {
				return;
			}
			const ssr = !!opts?.ssr;
			const key = `${ssr ? 'ssr:' : 'dom:'}${id}`;
			if (inFlight.has(key)) {
				return { code: '', map: null };
			}
			if (!fs.existsSync(filename)) {
				return;
			}
			const root = server.config.root;
			const requestUrl = filename.startsWith(root + '/')
				? filename.slice(root.length)
				: `/@fs/${filename.replace(/^\/+/, '')}`;
			inFlight.add(key);
			try {
				await server.transformRequest(requestUrl, { ssr });
				const reloaded = await server.pluginContainer.load(id, { ssr });
				return reloaded ?? { code: '', map: null };
			} finally {
				inFlight.delete(key);
			}
		}
	};
}

const env = loadEnv('development', process.cwd(), '');
const backendTarget = process.env.WEBUI_BACKEND_URL || env.WEBUI_BACKEND_URL || 'http://localhost:8080';
const buildInfo = resolveBuildInfo();

const { notices, licensesText } = await resolveThirdPartyNotices();

export default defineConfig({
	resolve: {
		conditions: ['onnxruntime-web-use-extern-wasm']
	},
	plugins: [
		sveltekit(),
		svelteStyleCacheFallback(),
		{
			name: 'third-party-licenses',
			apply: 'build',
			generateBundle() {
				this.emitFile({
					type: 'asset',
					fileName: 'THIRD_PARTY_LICENSES.txt',
					source: licensesText
				});
			}
		},
		viteStaticCopy({
			targets: [
				{ src: 'node_modules/chart.js/dist/chart.umd.min.js', dest: 'visualizations' },
				{ src: 'node_modules/dompurify/dist/purify.min.js', dest: 'visualizations' },
				{ src: 'node_modules/chart.js/LICENSE.md', dest: 'licenses/visualizations/chartjs' },
				{ src: 'node_modules/dompurify/LICENSE', dest: 'licenses/visualizations/dompurify' },
				{
					src: 'src/lib/encryption/vendor/THIRD_PARTY_LICENSES.txt',
					dest: 'licenses/encryption'
				},
				{
					src: ['node_modules/@novnc/novnc/docs/LICENSE*', 'node_modules/@novnc/novnc/AUTHORS'],
					dest: 'licenses/novnc'
				},
				{
					src: 'node_modules/onnxruntime-web/dist/*.jsep.*',

					dest: 'wasm'
				},
				{
					src: 'node_modules/pdfjs-dist/wasm/*',
					dest: 'wasm'
				}
			]
		})
	],
	define: {
		APP_VERSION: JSON.stringify(process.env.npm_package_version),
		APP_BUILD_HASH: JSON.stringify(buildInfo.hash),
		APP_BUILD_CHANNEL: JSON.stringify(buildInfo.channel),
		APP_LICENSES: JSON.stringify(notices)
	},
	build: {
		target: 'es2022',
		sourcemap: true
	},
	optimizeDeps: {
		esbuildOptions: { target: 'es2022' }
	},
	server: {
		fs: {
			allow: ['branding.json']
		},
		proxy: {
			'/api': {
				target: backendTarget,
				changeOrigin: true,
				ws: true
			},
			'/ollama': {
				target: backendTarget,
				changeOrigin: true
			},
			'/openai': {
				target: backendTarget,
				changeOrigin: true
			},
			'/oauth': {
				target: backendTarget,
				changeOrigin: true
			},
			'/ws': {
				target: backendTarget,
				changeOrigin: true,
				ws: true
			}
		}
	},
	worker: {
		format: 'es'
	},
	esbuild: {
		pure: process.env.ENV === 'dev' ? [] : ['console.log', 'console.debug', 'console.error']
	}
});
