import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const m=JSON.parse(readFileSync(new URL('tests/fixtures/v025-module.json',root),'utf8'));
test('regular v0.2.5 release uses stable latest manifest and version-pinned ZIP',()=>{
 assert.equal(m.id,'coast-forge-importer');assert.equal(m.version,'0.2.5');
 assert.equal(m.manifest,'https://github.com/Lemurensohn/coast-forge-importer/releases/latest/download/module.json');assert.ok(m.download.endsWith('/v0.2.5/coast-forge-importer-v0.2.5.zip'));
 assert.deepEqual(m.esmodules,['scripts/main.mjs','scripts/independent-aura-distance.mjs']);
 for(const p of [...m.esmodules,...m.styles])assert.ok(readFileSync(new URL(p,root)).length);
});
