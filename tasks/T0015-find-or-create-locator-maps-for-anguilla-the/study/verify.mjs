import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
const seen = new Map(), low = [];
for (const f of readdirSync('all')) {
    const raw = await sharp(`all/${f}`).resize(240).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let red = 0;
    for (let i = 0; i < raw.data.length; i += 3) { if (raw.data[i] > 170 && raw.data[i + 1] < 110 && raw.data[i + 2] < 100) { red++; } }
    if (red < 40) { low.push([red, f.slice(0, 2)]); }
    const h = createHash('sha1').update(readFileSync(`all/${f}`)).digest('hex'); if (seen.has(h)) { console.log('same image', f, seen.get(h)); } seen.set(h, f);
}
console.log('different images', seen.size, '| fewest highlighted pixels at phone size (240 px):', low.sort((a, b) => a[0] - b[0]).map((x) => x.reverse().join(' ')).join(', '));
