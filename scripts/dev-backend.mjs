import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const backendDir = join(rootDir, 'backend');

function parseDotEnv(filePath) {
	if (!existsSync(filePath)) return {};
	const result = {};
	const content = readFileSync(filePath, 'utf8');
	for (const rawLine of content.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith('#')) continue;
		const eqIdx = line.indexOf('=');
		if (eqIdx === -1) continue;
		const key = line.slice(0, eqIdx).trim();
		let val = line.slice(eqIdx + 1).trim();
		if (
			(val.startsWith("'") && val.endsWith("'")) ||
			(val.startsWith('"') && val.endsWith('"'))
		) {
			val = val.slice(1, -1);
		}
		if (key) result[key] = val;
	}
	return result;
}

const fileEnv = parseDotEnv(join(rootDir, '.env'));
const env = { ...fileEnv, ...process.env };

if (!env.WEBUI_SECRET_KEY) {
	const keyFile = join(backendDir, '.webui_secret_key');
	if (!existsSync(keyFile)) {
		writeFileSync(keyFile, randomBytes(24).toString('base64'), 'utf8');
	}
	env.WEBUI_SECRET_KEY = readFileSync(keyFile, 'utf8').trim();
}

const port = env.PORT || '8080';
const host = env.HOST || '0.0.0.0';
const wsDeflate = env.UVICORN_WS_PER_MESSAGE_DEFLATE || 'true';
env.PORT = port;
env.PYTHONUTF8 = env.PYTHONUTF8 || '1';
env.FORWARDED_ALLOW_IPS = env.FORWARDED_ALLOW_IPS || '*';
env.CORS_ALLOW_ORIGIN =
	env.CORS_ALLOW_ORIGIN || `http://localhost:5173;http://localhost:${port}`;

const venvPython =
	process.platform === 'win32'
		? join(backendDir, '.venv', 'Scripts', 'python.exe')
		: join(backendDir, '.venv', 'bin', 'python');
const pythonExe = existsSync(venvPython) ? venvPython : 'python';

const args = [
	'-m',
	'uvicorn',
	'open_webui.main:app',
	'--host',
	host,
	'--port',
	port,
	'--ws-per-message-deflate',
	wsDeflate,
	'--reload',
	...process.argv.slice(2)
];

console.log(`Starting Open WebUI backend on http://localhost:${port} using ${pythonExe}`);

const child = spawn(pythonExe, args, {
	cwd: backendDir,
	env,
	stdio: 'inherit'
});

function stopChild() {
	if (!child.pid) return;
	if (process.platform === 'win32') {
		spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
	} else {
		child.kill('SIGTERM');
	}
}

process.on('SIGINT', () => {
	stopChild();
	process.exit(0);
});
process.on('SIGTERM', () => {
	stopChild();
	process.exit(0);
});

child.on('exit', (code) => {
	process.exit(code ?? 0);
});
