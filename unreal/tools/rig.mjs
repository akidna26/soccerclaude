// Kerangka dan postur tiap pemain dari people.bin menjadi header C++. node unreal/tools/rig.mjs
import { readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
const root = new URL('../../', import.meta.url), b = gunzipSync(readFileSync(new URL('src/assets/people/people.bin', root))), H = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString());
const looks = readFileSync(new URL('src/view/looks.ts', root), 'utf8'), v = a => `{ ${a.map(x => +x.toFixed(6)).join(', ')} }`;
const out = ['bima', 'ucup', 'adit', 'rara', 'jabrik', 'danu'].map(id => { const h = H.find(q => q.id === id), t = +new RegExp(`${id}: .*?height: ([\\d.]+)`).exec(looks)[1]; return `\t{ "${id}", ${t}, { ${h.rest.map(v).join(', ')} }, { ${h.wrist.map(v).join(', ')} } },`; });
writeFileSync(new URL('unreal/BolaSore/Source/BolaSore/View/BolaRigData.inl', root), '// Dibuat oleh unreal/tools/rig.mjs, jangan diedit tangan.\n' + out.join('\n') + '\n');
