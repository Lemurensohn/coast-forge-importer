import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {parseImport,buildItemData} from '../scripts/schema.mjs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const m=JSON.parse(read('module.json'));
const previous=JSON.parse(read('tests/fixtures/v025-module.json'));
const retired=['precise-aura-rendering.mjs','independent-aura-distance.mjs'];
const oldKeys=['preciseAuraRendering','independentAuraDistance'];

test('v0.2.6 regular release keeps stable manifest URL, identity, compatibility and only native entrypoint',()=>{
 assert.equal(m.id,previous.id);assert.equal(m.version,'0.2.6');
 assert.equal(m.manifest,previous.manifest);assert.equal(m.manifest,'https://github.com/Lemurensohn/coast-forge-importer/releases/latest/download/module.json');
 assert.equal(m.download,'https://github.com/Lemurensohn/coast-forge-importer/releases/download/v0.2.6/coast-forge-importer-v0.2.6.zip');
 assert.deepEqual(m.esmodules,['scripts/main.mjs']);
 for(const field of ['title','authors','compatibility','system','styles','readme','url'])assert.deepEqual(m[field],previous[field]);
 for(const p of [...m.esmodules,...m.styles])assert.ok(read(p).length);
});
test('active runtime scripts do not import retired patches, register retired settings or wrap aura distance/visual functions',()=>{
 const paths=readdirSync(new URL('scripts/',root)).filter(p=>p.endsWith('.mjs')&&!retired.includes(p));
 assert.equal(paths.length,15);
 for(const p of paths){const src=read('scripts/'+p);for(const token of [...retired,...oldKeys,'_getPolygonConfiguration','SquareGrid.prototype.measurePath'])assert.ok(!src.includes(token),`${p} refers to retired functionality ${token}`);}
});
test('retired source and historical manifest fixtures remain available for old regression tests',()=>{
 for(const p of retired)assert.ok(read('scripts/'+p).length);
 for(const v of ['023','024','025'])assert.ok(JSON.parse(read(`tests/fixtures/v${v}-module.json`)).version);
});
async function boot(enabled){
 const events=[],settings=[],reads=[],writes=[];const callbacks=new Map();const module={};
 const square=class {measurePath(){return {distance:42};}};
 const source=class {_getPolygonConfiguration(){return {radius:60};}};
 const dist=square.prototype.measurePath, visual=source.prototype._getPolygonConfiguration;
 const globals={foundry:globalThis.foundry,Hooks:globalThis.Hooks,game:globalThis.game};
 globalThis.foundry={applications:{api:{DialogV2:{}}},grid:{SquareGrid:square}};
 globalThis.Hooks={once:(name,fn)=>{events.push(name);callbacks.set(name,fn);},on:(name,fn)=>{events.push(name);return fn;}};
 globalThis.game={system:{id:'dnd5e'},user:{isGM:false},modules:new Map([[m.id,module],['auraeffects',{active:true,version:'1.5.2',source}]]),settings:{register:(id,key,cfg)=>settings.push({id,key,cfg}),get:(id,key)=>{reads.push(key);return oldKeys.includes(key)?true:enabled;},set:(...args)=>{writes.push(args);}}};
 try{
  for(const p of m.esmodules)await import(new URL(p+'?v026-boot-'+enabled,root));
  callbacks.get('init')();await callbacks.get('ready')();
  assert.deepEqual(settings.map(s=>s.key).sort(),['advancedSummoningEnabled','effectPack','itemPack','journalPack']);
  assert.deepEqual(reads,['advancedSummoningEnabled']);assert.deepEqual(writes,[]);
  assert.equal(square.prototype.measurePath,dist);assert.equal(source.prototype._getPolygonConfiguration,visual);
  assert.ok(!events.includes('setup'));assert.ok(!events.some(n=>/updateToken|combat|aura/i.test(n)));
  assert.equal(module.api.summonRuntimeStatus,enabled?'ready':'disabled');assert.equal(typeof module.api.open,'function');assert.equal(typeof module.api.parse,'function');assert.equal(typeof module.api.build,'function');
  assert.equal(events.includes('dnd5e.preSummonToken'),enabled);assert.equal(events.includes('dnd5e.preUseActivity'),enabled);
 } finally {for(const [k,v] of Object.entries(globals)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
}
test('startup ignores stale enabled aura settings, normal importer available with Advanced Summoning disabled',()=>boot(false));
test('startup ignores stale enabled aura settings, normal Advanced Summoning runtime available when enabled',()=>boot(true));
test('native aura fixture still compiles real Aura Effects data and no automatic durations',()=>{
 const p=parseImport(read('examples/73-aura-effects-TEST.json'));let i=0;
 const effects=p.items.flatMap(x=>buildItemData(x,()=>String(++i).padStart(16,'0')).effects);
 assert.equal(effects.length,4);for(const e of effects){assert.equal(e.type,'auraeffects.aura');assert.equal(e.flags.auraeffects.originalType,'base');assert.equal(e.duration,undefined);}
 const blue=effects.find(e=>e.system.color.toLowerCase()==='#4da3ff');assert.equal(blue.system.distanceFormula,'60');
});
