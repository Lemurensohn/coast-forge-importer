import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInThisContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {helperURLCandidates,matchedAuraHelperURL,isAuraMeasurement,resolveHelperRoute,installDistancePatch,probeDistance,activateIndependentAura} from '../scripts/independent-aura-distance.mjs';

// Recorded browser frame structure from the Forge live failure, with the
// private world hostname replaced by a synthetic one.
const world='https://example.eu.forge-vtt.com/modules/auraeffects/scripts/helpers.mjs';
const cdn='https://assets.forge-vtt.com/bazaar/modules/auraeffects/1.5.2/scripts/helpers.mjs';
const recorded=`Error\n    at Object.measurePath (eval at #executeScript (https://example.eu.forge-vtt.com/scripts/foundry.mjs:45528:16), <anonymous>:26:16)\n    at getDistance (${cdn}:22:21)\n    at getTokenToTokenDistance (${cdn}:53:22)\n    at Macro.eval (eval at #executeScript (https://example.eu.forge-vtt.com/scripts/foundry.mjs:45528:16), <anonymous>:41:3)\n    at async #onExecute (https://example.eu.forge-vtt.com/scripts/foundry.mjs:97764:5)`;

test('recorded Forge live stack matches pinned CDN despite original world import URL',()=>{
 assert.deepEqual(helperURLCandidates(world),[world,cdn]);
 assert.equal(matchedAuraHelperURL(recorded,world),cdn);
 assert.equal(isAuraMeasurement(recorded,world),true);
});
test('native world path and Firefox pinned CDN frames are accepted',()=>{
 assert.equal(matchedAuraHelperURL(recorded.replaceAll(cdn,world),world),world);
 assert.equal(matchedAuraHelperURL(`wrapper@file:1:1\ngetDistance@${cdn}:22:21\ngetTokenToTokenDistance@${cdn}:53:22`,world),cdn);
});
test('reject wrong version, scheme, CDN lookalike, arbitrary module, query, mixed frame origins',()=>{
 for(const value of [cdn.replace('1.5.2','1.5.3'),cdn.replace('https:','http:'),cdn.replace('assets.forge-vtt.com','assets.forge-vtt.com.invalid'),cdn.replace('auraeffects/','other-module/'),cdn+'?x=1']){
  assert.equal(isAuraMeasurement(recorded.replaceAll(cdn,value),world),false);
 }
 assert.equal(isAuraMeasurement(recorded.replace(cdn,world),world),false);
 assert.equal(isAuraMeasurement(recorded.replace('at getDistance','at ordinaryCaller'),world),false);
});
test('non-Forge and Forge lookalike origins do not authorize the CDN alias',()=>{
 for(const u of [world.replace('example.eu.forge-vtt.com','localhost'),world.replace('forge-vtt.com','forge-vtt.com.invalid'),world.replace('https:','http:'),world.replace('scripts/helpers.mjs','scripts/other.mjs')]){
  assert.deepEqual(helperURLCandidates(u),[u]);assert.equal(isAuraMeasurement(recorded,u),false);
 }
});
test('resolve actual world route independently of importer CDN and honor route prefix',()=>{
 const env={location:{origin:'https://example.eu.forge-vtt.com'},foundry:{utils:{getRoute:p=>'/prefix/'+p}}};
 assert.equal(resolveHelperRoute(env,'https://different.cdn/path/scripts/independent-aura-distance.mjs'),'https://example.eu.forge-vtt.com/prefix/modules/auraeffects/scripts/helpers.mjs');
 assert.equal(resolveHelperRoute({},'https://local/modules/coast-forge-importer/scripts/independent-aura-distance.mjs'),'https://local/modules/auraeffects/scripts/helpers.mjs');
});
// Actual V8 frames from an independent test double executed with a Forge CDN
// filename. This exercises the real startup probe and not just string parsing.
const source=readFileSync(new URL('./fixtures/mock-aura-helper.mjs',import.meta.url),'utf8').replaceAll('export function','function');
const vendor=runInThisContext(`(function(){${source}\nreturn {getTokenToTokenDistance,ordinaryCaller};})()`,{filename:cdn});
class Grid {
 constructor({size=100,distance=5}={}){Object.assign(this,{size,distance,type:1,isGridless:false});}
 getCenterPoint({i,j}){return {x:(j+.5)*this.size,y:(i+.5)*this.size};}
 measurePath([a,b]){return {distance:Math.max(Math.abs(b.x-a.x)*this.distance/this.size,Math.abs(b.y-a.y)*this.distance/this.size,Math.abs(b.elevation-a.elevation)),cost:42};}
}
test('actual V8 CDN frames pass startup 2D and 3D checks; ordinary measurement stays native',()=>{
 const patch=installDistancePatch(Grid,world);try {
  assert.equal(probeDistance(Grid,vendor.getTokenToTokenDistance,patch),true);assert.equal(patch.matchedHelperURL,cdn);
  const grid=new Grid(), a={x:50,y:50,elevation:0},b={x:1050,y:650,elevation:0};
  assert.equal(vendor.ordinaryCaller(grid,a,b),50);assert.equal(grid.measurePath([a,b]).cost,42);
 } finally {patch.restore();}
});
function activation(){
 class S{_getPolygonConfiguration(){return {boundaryShapes:[]};}}
 const warnings=[];
 const env={PIXI:{Circle:class{},Polygon:class{}},foundry:{grid:{SquareGrid:Grid}},game:{release:{generation:13},settings:{get:()=>true},modules:{get:()=>({version:'1.5.2',active:true})}},ui:{notifications:{warn:m=>warnings.push(m)}}};
 return {env,S,warnings};
}
test('visual modules resolve from the canonical helper URL after successful real CDN probe',async()=>{
 const {env,S,warnings}=activation();const urls=[];
 const result=await activateIndependentAura({env,helperURL:world,loadVendor:async()=>vendor,loadVisual:async u=>{urls.push(u);return {AuraPointEffectSource:S,updateAllVisualizations(){}};}});
 try{assert.ok(result);assert.deepEqual(urls,[cdn]);assert.equal(warnings.length,0);assert.ok(result.verify());}finally{result?.disable();}
});
test('failed canonical visual import restores the distance patch, warns and leaves native result',async()=>{
 const {env,warnings}=activation();const original=Grid.prototype.measurePath;
 const result=await activateIndependentAura({env,helperURL:world,loadVendor:async()=>vendor,loadVisual:async()=>{throw Error('test failure');}});
 assert.equal(result,null);assert.equal(Grid.prototype.measurePath,original);assert.equal(warnings.length,1);
});
test('startup rejects non-finite result even when a real vendor measurement was intercepted',()=>{
 const patch=installDistancePatch(Grid,world);try{assert.throws(()=>probeDistance(Grid,(...args)=>{vendor.getTokenToTokenDistance(...args);return NaN;},patch),/vendor caller\/2D probe failed/);}finally{patch.restore();}
});
