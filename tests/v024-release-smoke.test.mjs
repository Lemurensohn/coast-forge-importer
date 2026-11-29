import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('tests/fixtures/v024-module.json',root),'utf8'));
test('test manifest replaces only the legacy aura entrypoint, preserves original importer and ID',()=>{
 assert.equal(manifest.id,'coast-forge-importer');assert.equal(manifest.version,'0.2.4-test.1');
 assert.deepEqual(manifest.esmodules,['scripts/main.mjs','scripts/independent-aura-distance.mjs']);
 for(const path of [...manifest.esmodules,...manifest.styles])assert.ok(readFileSync(new URL(path,root)).length);
 assert.ok(readFileSync(new URL('scripts/precise-aura-rendering.mjs',root)).length);
});
test('candidate manifest and download pinned to prerelease tag, not latest',()=>{
 assert.ok(manifest.manifest.endsWith('/v0.2.4-test.1/module.json'));
 assert.ok(manifest.download.endsWith('/v0.2.4-test.1/coast-forge-importer-v0.2.4-test.1.zip'));
 assert.equal(manifest.compatibility.minimum,'13');assert.equal(manifest.compatibility.maximum,'13');
});
