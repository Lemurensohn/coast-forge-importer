import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {parseImport} from '../scripts/schema.mjs';
const root=new URL('../',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('tests/fixtures/v023-module.json',root),'utf8'));
test('manifest includes original entrypoint and additive patch',()=>{
 assert.equal(manifest.id,'coast-forge-importer');assert.equal(manifest.version,'0.2.3');assert.deepEqual(manifest.esmodules,['scripts/main.mjs','scripts/precise-aura-rendering.mjs']);
 for(const path of [...manifest.esmodules,...manifest.styles]) assert.ok(readFileSync(new URL(path,root)).length);
 assert.ok(manifest.download.endsWith('/v0.2.3/coast-forge-importer-v0.2.3.zip'));
});
for(const f of readdirSync(new URL('examples/',root)).filter(f=>f.endsWith('.json'))){
 test('existing example parses: '+f,()=>assert.equal(parseImport(readFileSync(new URL('examples/'+f,root),'utf8')).schemaVersion,1));
}
test('patch registers independent opt-in world setting; disabled startup does not load vendor',async()=>{
 const callbacks=new Map();const registered=[];
 globalThis.Hooks={once:(key,fn)=>callbacks.set(key,fn)};
 globalThis.game={settings:{register:(...args)=>registered.push(args),get:()=>false}};
 try {
  await import('../scripts/precise-aura-rendering.mjs?registration-smoke');
  callbacks.get('init')();assert.equal(registered.length,1);
  const [id,key,opts]=registered[0];assert.equal(id,manifest.id);assert.equal(key,'preciseAuraRendering');assert.equal(opts.scope,'world');assert.equal(opts.default,false);assert.equal(opts.requiresReload,true);
  await callbacks.get('ready')();
 } finally {delete globalThis.Hooks;delete globalThis.game;}
});
