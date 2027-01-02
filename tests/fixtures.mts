import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FIXTURES_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

export function readFixture(relativePath: string): string {
	return readFileSync(path.join(FIXTURES_ROOT, relativePath), 'utf8');
}

export function renderFixture(relativePath: string, values: Record<string, string>): string {
	let content = readFixture(relativePath);
	for (const [key, value] of Object.entries(values)) {
		content = content.split(`{{${key}}}`).join(value);
	}
	return content;
}
