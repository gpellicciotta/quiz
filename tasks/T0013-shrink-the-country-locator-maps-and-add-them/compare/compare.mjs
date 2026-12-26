// Compares ways to shrink the locator maps; usage: node compare.mjs SOURCE_DIR OUT_DIR [ids...]
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { optimize } from 'svgo';

const [source, out, ...ids] = process.argv.slice(2);
const list = ids.length > 0 ? ids : readdirSync(source).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4));
mkdirSync(out, { recursive: true });

function text(buffer) {
    if (buffer[0] === 0xff && buffer[1] === 0xfe) {
        return buffer.subarray(2).toString('utf16le').replace(/encoding="utf-16"/i, 'encoding="utf-8"');
    }
    return buffer.toString('utf8');
}

const methods = {
    'svgo-p1': (svg) => Buffer.from(optimize(svg, { multipass: true, floatPrecision: 1 }).data),
    'svgo-p0': (svg) => Buffer.from(optimize(svg, { multipass: true, floatPrecision: 0 }).data),
    'png-600': (svg) => new Resvg(svg, { fitTo: { mode: 'width', value: 600 }, background: 'white' }).render().asPng(),
    'png-480': (svg) => new Resvg(svg, { fitTo: { mode: 'width', value: 480 }, background: 'white' }).render().asPng(),
    'png-400': (svg) => new Resvg(svg, { fitTo: { mode: 'width', value: 400 }, background: 'white' }).render().asPng(),
};
const selected = (process.env.METHODS ?? Object.keys(methods).join(',')).split(',');
const totals = Object.fromEntries(selected.map((m) => [m, { total: 0, max: 0, maxId: '' }]));
let original = 0;
for (const id of list) {
    process.stderr.write(id + " ");
    const buffer = readFileSync(path.join(source, `${id}.svg`));
    original += buffer.length;
    const svg = text(buffer);
    const row = [id, buffer.length];
    for (const m of selected) {
        const start = Date.now();
        const result = methods[m](svg);
        writeFileSync(path.join(out, `${id}.${m}.${m.startsWith('png') ? 'png' : 'svg'}`), result);
        totals[m].total += result.length;
        if (result.length > totals[m].max) {
            Object.assign(totals[m], { max: result.length, maxId: id });
        }
        row.push(`${m}=${result.length} (${Date.now() - start} ms)`);
    }
    if (ids.length > 0) {
        console.log(row.join('  '));
    }
}
console.log(`maps=${list.length} original=${original}`);
for (const [m, t] of Object.entries(totals)) {
    console.log(`${m}: total=${t.total} max=${t.max} (${t.maxId})`);
}
