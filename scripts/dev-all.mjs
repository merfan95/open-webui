import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const children = [];
let shuttingDown = false;

function prefixStream(stream, label, colorCode, target) {
	if (!stream) return;
	let buffer = '';
	const prefix = `\x1b[${colorCode}m[${label}]\x1b[0m `;
	stream.on('data', (chunk) => {
		buffer += chunk.toString();
		const lines = buffer.split(/\r?\n/);
		buffer = lines.pop() ?? '';
		for (const line of lines) {
			target.write(`${prefix}${line}\n`);
		}
	});
	stream.on('end', () => {
		if (buffer.length > 0) {
			target.write(`${prefix}${buffer}\n`);
		}
	});
}

function killTree(child) {
	if (!child?.pid) return;
	if (process.platform === 'win32') {
		spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
	} else {
		try {
			child.kill('SIGTERM');
		} catch {}
	}
}

function shutdown(exitCode = 0) {
	if (shuttingDown) return;
	shuttingDown = true;
	for (const child of children) {
		killTree(child);
	}
	process.exit(exitCode);
}

function startService(name, colorCode, command, args) {
	const child = spawn(command, args, {
		cwd: rootDir,
		env: { ...process.env, FORCE_COLOR: '1' },
		shell: process.platform === 'win32' && command.endsWith('.cmd'),
		stdio: ['ignore', 'pipe', 'pipe']
	});
	children.push(child);
	prefixStream(child.stdout, name, colorCode, process.stdout);
	prefixStream(child.stderr, name, colorCode, process.stderr);
	child.on('exit', (code) => {
		if (!shuttingDown) {
			console.error(`[${name}] exited with code ${code ?? 0}, stopping dev servers...`);
			shutdown(code ?? 0);
		}
	});
	return child;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

startService('backend', '36', 'node', ['scripts/dev-backend.mjs']);
startService('frontend', '35', npmCmd, ['run', 'dev']);
