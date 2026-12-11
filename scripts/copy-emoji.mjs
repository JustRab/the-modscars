// Copia los SVG de Twemoji (CC-BY 4.0) a public/emoji para que todos los
// sistemas (incluido Windows, que no dibuja banderas) vean los mismos emojis.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const src = dirname(require.resolve('@twemoji/svg/package.json'));
const dest = join(process.cwd(), 'public', 'emoji');
if (existsSync(dest) && readdirSync(dest).length > 3000) process.exit(0);
mkdirSync(dest, { recursive: true });
for (const f of readdirSync(src)) if (f.endsWith('.svg')) cpSync(join(src, f), join(dest, f));
console.log('Twemoji copiados a public/emoji');
