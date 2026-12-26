import { readdirSync } from 'node:fs';
import sharp from 'sharp';
const files = readdirSync('all').filter((f) => f.endsWith('.webp-400.webp')).sort();
const size = 120, cols = 16;
const parts = await Promise.all(files.map(async (f, i) => ({
    input: await sharp(`all/${f}`).resize({ width: size, height: size, fit: 'contain', background: '#fff' }).png().toBuffer(),
    left: (i % cols) * size, top: Math.floor(i / cols) * size,
})));
const half = Math.ceil(files.length / cols / 2) * cols;
for (const [n, group] of [[1, parts.slice(0, half)], [2, parts.slice(half)]]) {
    const rows = Math.ceil(group.length / cols);
    const shift = n === 1 ? 0 : (half / cols) * size;
    await sharp({ create: { width: cols * size, height: rows * size, channels: 3, background: '#888' } })
        .composite(group.map((p) => ({ ...p, top: p.top - shift }))).png().toFile(`sheet-${n}.png`);
}
console.log(files.slice(0, half).map((f) => f.slice(0, 2)).join(' '));
console.log(files.slice(half).map((f) => f.slice(0, 2)).join(' '));
