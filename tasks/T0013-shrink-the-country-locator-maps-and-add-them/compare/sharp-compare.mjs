// Compares sharp outputs of the locator maps; usage: node sharp-compare.mjs SOURCE_DIR OUT_DIR [ids...]
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [source, out, ...ids] = process.argv.slice(2);
const list = ids.length > 0 ? ids : readdirSync(source).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4));
mkdirSync(out, { recursive: true });

async function render(buffer, width) {
    const meta = await sharp(buffer, { unlimited: true }).metadata();
    const density = Math.min(2400, Math.ceil(72 * width * 1.5 / meta.width));
    return sharp(buffer, { unlimited: true, density }).flatten({ background: '#ffffff' }).resize({ width });
}
const methods = {
    'webp-400': async (b) => (await render(b, 400)).webp({ quality: 80 }).toBuffer(),
    'webp-600': async (b) => (await render(b, 600)).webp({ quality: 80 }).toBuffer(),
    'png8-600': async (b) => (await render(b, 600)).png({ palette: true, colours: 64, effort: 10 }).toBuffer(),
    'png8-400': async (b) => (await render(b, 400)).png({ palette: true, colours: 64, effort: 10 }).toBuffer(),
};
const selected = (process.env.METHODS ?? Object.keys(methods).join(',')).split(',');
const totals = Object.fromEntries(selected.map((m) => [m, { total: 0, max: 0, maxId: '', over: [] }]));
let original = 0;
for (const id of list) {
    const raw = readFileSync(path.join(source, `${id}.svg`));
    original += raw.length;
    const buffer = raw[0] === 0xff && raw[1] === 0xfe ? Buffer.from(raw.subarray(2).toString('utf16le').replace(/encoding="utf-16"/i, 'encoding="utf-8"')) : raw;
    process.stderr.write(id + ' ');
    const row = [id, raw.length];
    for (const m of selected) {
        const start = Date.now();
        const result = await methods[m](buffer);
        writeFileSync(path.join(out, `${id}.${m}.${m.split('-')[0].replace('png8', 'png')}`), result);
        const t = totals[m];
        t.total += result.length;
        if (result.length > t.max) {
            Object.assign(t, { max: result.length, maxId: id });
        }
        row.push(`${m}=${result.length} (${Date.now() - start} ms)`);
    }
    if (ids.length > 0) {
        console.log(row.join('  '));
    }
}
console.log(`maps=${list.length} original=${original}`);
for (const [m, t] of Object.entries(totals)) {
    console.log(`${m}: total=${t.total} average=${Math.round(t.total / list.length)} max=${t.max} (${t.maxId})`);
}
