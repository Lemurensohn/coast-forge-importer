import {test} from 'node:test';
import assert from 'node:assert/strict';
import {euclideanDistance,isAuraMeasurement,installDistancePatch,auraBoundary,correctedBoundary,installVisualPatch,probeDistance,activateIndependentAura,registerSettings,SETTING,LEGACY_SETTING} from '../scripts/independent-aura-distance.mjs';
import * as helper from './fixtures/mock-aura-helper.mjs';
const helperURL=new URL('./fixtures/mock-aura-helper.mjs',import.meta.url).href;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const p=(x,y,elevation=0)=>({x,y,elevation});
function gridClasses(){
 class Base {measurePath(points,options){const [a,b]=points;return {distance:Math.max(Math.abs(a.x-b.x)*this.distance/this.size,Math.abs(a.y-b.y)*this.distance/this.size,Math.abs(a.elevation-b.elevation)),options,waypoints:points,cost:123};}}
 class Grid extends Base {
  constructor({size=100,distance=5,diagonals=0}={}){super();Object.assign(this,{size,distance,diagonals,type:1,isGridless:false});}
  getCenterPoint({i,j}){return {x:(j+.5)*this.size,y:(i+.5)*this.size};}
 }
 return {Grid,Base};
}
function tokens(grid,offsetsA,offsetsB,elevB=0){
 const scene={grid};
 const token=(offsets,elevation)=>({parent:scene,elevation,object:{externalRadius:50},getOccupiedGridSpaceOffsets(origin={}){return offsets.map(o=>({i:o.i+(origin.i??0),j:o.j+(origin.j??0)}));}});
 return [token(offsetsA,0),token(offsetsB,elevB)];
}
function fixture(){const {Grid,Base}=gridClasses(),grid=new Grid();const patch=installDistancePatch(Grid,helperURL);return {Grid,Base,grid,patch};}
class Circle{constructor(x,y,radius){Object.assign(this,{x,y,radius});}}
class Polygon{constructor(points){this.points=points;}}
const envPixi={PIXI:{Circle,Polygon}};
const cells=(w,h=w)=>Array.from({length:w*h},(_,i)=>({x:(i%w-(w-1)/2)*100,y:(Math.floor(i/w)-(h-1)/2)*100}));
const boundary=(centers,radius)=>auraBoundary({origin:p(0,0),centers,radius,Circle,Polygon});
function sourceFixture(w=1,radius=60){
 const {Grid}=gridClasses(),grid=new Grid();
 const center={x:w*50,y:w*50};
 const doc={parent:{grid},getCenterPoint:()=>center,getOccupiedGridSpaceOffsets:()=>Array.from({length:w*w},(_,i)=>({i:Math.floor(i/w),j:i%w}))};
 const source={origin:center,radius:radius*20,effect:{system:{distance:radius}},object:{document:doc},data:{color:'#123456',alpha:.2}};
 const config={radius:radius*20+50,boundaryShapes:[new Polygon([0,0,1,1]),'wall-marker'],source:'unchanged'};
 return {source,config,grid};
}

test('screenshot: 11x6 cells = 62.65 Euclidean, not 67.43 octile, and outside 60',()=>{const d=euclideanDistance({size:100,distance:5},p(0,0),p(1100,600));close(d,Math.hypot(55,30));assert.ok(d>60);close(6*5*Math.SQRT2+5*5,67.42640687119285);});
test('critical counterexample: 10x6 cells is inside round 60 but outside Exact grid',()=>{const d=euclideanDistance({size:100,distance:5},p(0,0),p(1000,600));close(d,Math.hypot(50,30));assert.ok(d<60);assert.ok(6*5*Math.SQRT2+4*5>60);});
test('60 ft exact boundary is inclusive in every cardinal direction',()=>{for(const [x,y] of [[1200,0],[-1200,0],[0,1200],[0,-1200]])assert.equal(euclideanDistance({size:100,distance:5},p(0,0),p(x,y)),60);});
test('vertical and mixed elevation measurements use scene units, not pixels',()=>{const g={size:100,distance:5};assert.equal(euclideanDistance(g,p(0,0,0),p(0,0,60)),60);assert.equal(euclideanDistance(g,p(0,0,-10),p(600,0,30)),50);});
test('invalid points, elevations and grid scales are rejected',()=>{for(const [g,a,b] of [[{size:0,distance:5},p(0,0),p(1,1)],[{size:1,distance:-5},p(0,0),p(1,1)],[{size:100,distance:5},{x:0,y:0},p(1,1)],[{size:100,distance:5},p(NaN,0),p(1,1)]])assert.equal(euclideanDistance(g,a,b),null);});
test('non-5ft grid scale works',()=>assert.equal(euclideanDistance({size:80,distance:10},p(0,0),p(240,320)),50));
test('Chromium and Firefox precise vendor stack accepted',()=>{for(const s of [`Error\n at SquareGrid.coastAuraMeasurePath (https://a/c.mjs:4:5)\n at getDistance (${helperURL}:20:21)\n at Module.getTokenToTokenDistance (${helperURL}:50:24)`,`coastAuraMeasurePath@https://a/c.mjs:4:5\ngetDistance@${helperURL}:20:21\ngetTokenToTokenDistance@${helperURL}:50:24`])assert.equal(isAuraMeasurement(s,helperURL),true);});
test('same filename elsewhere, unknown parent and deeper nested vendor frames rejected',()=>{const base=`Error\n at wrap (x:1:1)\n at getDistance (${helperURL}:20:21)\n at getTokenToTokenDistance (${helperURL}:50:24)`;for(const s of [base.replaceAll(helperURL,'https://evil/helpers.mjs'),base.replace('getTokenToTokenDistance','anotherFunction'),base.replace(' at getDistance',' at unrelated (x:2:2)\n at getDistance'),null])assert.equal(isAuraMeasurement(s,helperURL),false);});
test('actual V8 call stack from test module matches and only vendor distance is changed',()=>{const {grid,patch}=fixture();const [a,b]=tokens(grid,[{i:0,j:0}],[{i:6,j:10}]);close(helper.getTokenToTokenDistance(a,b),Math.hypot(50,30));assert.equal(patch.hits,1);const points=[p(50,50),p(1050,650)];assert.equal(grid.measurePath(points).distance,50);assert.equal(helper.ordinaryCaller(grid,...points),50);assert.equal(patch.hits,1);});
test('normal grid result, cost, options, multi-waypoint and native this remain intact',()=>{const {grid,patch}=fixture();const a=p(0,0),b=p(100,100);const options={cost:()=>17};assert.deepEqual(grid.measurePath([a,b],options),{distance:5,options,waypoints:[a,b],cost:123});assert.equal(grid.measurePath([a,b,p(200,100)]).distance,5);assert.equal(patch.hits,0);});
test('non-square and gridless grids retain native calls even with vendor stack',()=>{const {grid,patch}=fixture();const [a,b]=tokens(grid,[{i:0,j:0}],[{i:6,j:10}]);grid.type=2;assert.equal(helper.getTokenToTokenDistance(a,b),50);grid.type=1;grid.isGridless=true;assert.equal(helper.getTokenToTokenDistance(a,b),50);assert.equal(patch.hits,0);});
test('disabled and restored patch uses native vendor result',()=>{const {Grid}=gridClasses(),grid=new Grid();let enabled=false;const patch=installDistancePatch(Grid,helperURL,{isEnabled:()=>enabled});const [a,b]=tokens(grid,[{i:0,j:0}],[{i:6,j:10}]);assert.equal(helper.getTokenToTokenDistance(a,b),50);enabled=true;close(helper.getTokenToTokenDistance(a,b),Math.hypot(50,30));assert.ok(patch.restore());assert.equal(Object.hasOwn(Grid.prototype,'measurePath'),false);assert.equal(helper.getTokenToTokenDistance(a,b),50);});
test('base class patches made after installation still receive non-vendor calls',()=>{const {grid,Base,patch}=fixture();Base.prototype.measurePath=function(){return {distance:991}};assert.equal(grid.measurePath([p(0,0),p(100,100)]).distance,991);assert.equal(patch.hits,0);});
test('missing or non-configurable method cannot be patched',()=>{assert.equal(installDistancePatch(class {},helperURL),null);class G{}Object.defineProperty(G.prototype,'measurePath',{value(){},configurable:false});assert.equal(installDistancePatch(G,helperURL),null);});
test('restoring does not overwrite a third-party replacement',()=>{const {Grid,patch}=fixture();const later=()=>({distance:99});Grid.prototype.measurePath=later;assert.equal(patch.restore(),false);assert.equal(Grid.prototype.measurePath,later);});
test('native wall gate is retained and blocked pair never reaches patch',()=>{const {grid,patch}=fixture();const [a,b]=tokens(grid,[{i:0,j:0}],[{i:6,j:10}]);assert.equal(helper.getTokenToTokenDistance(a,b,{blocked:()=>true}),Infinity);assert.equal(patch.hits,0);close(helper.getTokenToTokenDistance(a,b,{blocked:()=>false}),Math.hypot(50,30));});
test('larger token receiver uses nearest occupied cell, not art center',()=>{const {grid}=fixture();const [a,b]=tokens(grid,[{i:0,j:0}],[{i:0,j:12},{i:0,j:13},{i:1,j:12},{i:1,j:13}]);assert.equal(helper.getTokenToTokenDistance(a,b),60);});
test('larger source and receiver retain native pair iteration and wall filtering',()=>{const {grid}=fixture();const [a,b]=tokens(grid,[{i:0,j:0},{i:0,j:1}],[{i:0,j:3},{i:1,j:3}]);assert.equal(helper.getTokenToTokenDistance(a,b),10);assert.equal(helper.getTokenToTokenDistance(a,b,{blocked:(p)=>p.x===150}),15);});
test('native old/new movement origins support entering and leaving in either direction',()=>{const {grid}=fixture();const [a,b]=tokens(grid,[{i:0,j:0}],[{i:6,j:10}]);assert.ok(helper.getTokenToTokenDistance(a,b)<=60);assert.ok(helper.getTokenToTokenDistance(a,b,{originB:{j:1}})>60);assert.ok(helper.getTokenToTokenDistance(a,b,{originA:{j:-1}})>60);assert.ok(helper.getTokenToTokenDistance(a,b,{originB:{elevation:20}})>60);});
test('runtime probe checks actual imported helper and isolates ordinary ruler',()=>{const {Grid,patch}=fixture();assert.equal(probeDistance(Grid,helper.getTokenToTokenDistance,patch),true);});
test('runtime probe fails when vendor caller is not actually intercepted',()=>{const {Grid}=gridClasses(),patch=installDistancePatch(Grid,'https://wrong/helper.mjs');assert.throws(()=>probeDistance(Grid,helper.getTokenToTokenDistance,patch),/vendor caller/);});
for(const radius of [5,10,15,30,60,120]){
 test(`radius ${radius}: planar circle agrees with all discrete offsets and angles`,()=>{const {grid}=fixture(),c=boundary([p(0,0)],radius*20);assert.equal(c.radius,radius*20);const n=radius/5+2;for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const [a,b]=tokens(grid,[{i:0,j:0}],[{i,j}]);const d=helper.getTokenToTokenDistance(a,b);assert.equal(d<=radius,Math.hypot(i*100,j*100)<=c.radius);}});
}
for(const w of [2,3,4])for(const radius of [5,10,15,30,60,120]){
 test(`${w}x${w} source, ${radius}ft radius: sampled vertices lie on occupied-center union`,()=>{const cs=cells(w),poly=boundary(cs,radius*20);assert.ok(poly instanceof Polygon);assert.equal(poly.points.length,1440);for(let i=0;i<poly.points.length;i+=2){const min=Math.min(...cs.map(c=>Math.hypot(c.x-poly.points[i],c.y-poly.points[i+1])));close(min,radius*20);}});
}
test('extremely short, disconnected footprint returns fallback rather than fake polygon',()=>assert.equal(boundary(cells(4),20),null));
test('rectangular 2x4 occupied footprint with 5ft radius is supported',()=>assert.ok(boundary(cells(2,4),100) instanceof Polygon));
test('invalid/zero geometry does not create a boundary',()=>{assert.equal(boundary([],100),null);assert.equal(boundary([p(0,0)],0),null);assert.equal(boundary([p(NaN,0)],100),null);});
test('square Equidistant native polygon is replaced by the true circular boundary',()=>{const {source,config}=sourceFixture();const c=correctedBoundary(source,config,envPixi);assert.ok(c instanceof Circle);assert.equal(c.radius,1200);assert.deepEqual([c.x,c.y],[50,50]);});
test('dynamic radius follows effect data and translates with animated origin',()=>{const {source,config}=sourceFixture();source.effect.system.distance=30;source.origin={x:150,y:250};const c=correctedBoundary(source,config,envPixi);assert.equal(c.radius,600);assert.deepEqual([c.x,c.y],[150,250]);});
test('visual wrapper preserves color/alpha, native collision entries and existing objects; restoration works',()=>{const {source,config}=sourceFixture();class Source{_getPolygonConfiguration(){return config;}}const patch=installVisualPatch(Source,envPixi);const newConfig=Source.prototype._getPolygonConfiguration.call(source);assert.ok(newConfig.boundaryShapes[0] instanceof Circle);assert.equal(newConfig.boundaryShapes[1],'wall-marker');assert.equal(newConfig.radius,config.radius);assert.equal(newConfig.source,config.source);assert.deepEqual(source.data,{color:'#123456',alpha:.2});assert.ok(config.boundaryShapes[0] instanceof Polygon);assert.ok(patch.restore());assert.equal(Source.prototype._getPolygonConfiguration.call(source),config);});
test('multiple simultaneous sources have independent colors and radius',()=>{const a=sourceFixture(1,30),b=sourceFixture(1,60);b.source.data.color='#0000ff';assert.equal(correctedBoundary(a.source,a.config,envPixi).radius,600);assert.equal(correctedBoundary(b.source,b.config,envPixi).radius,1200);assert.equal(a.source.data.color,'#123456');assert.equal(b.source.data.color,'#0000ff');});
test('non-square or disabled visual wrapper returns original',()=>{const {source,config,grid}=sourceFixture();grid.type=2;class S{_getPolygonConfiguration(){return config;}}const patch=installVisualPatch(S,envPixi,()=>false);assert.equal(S.prototype._getPolygonConfiguration.call(source),config);patch.restore();installVisualPatch(S,envPixi);assert.equal(S.prototype._getPolygonConfiguration.call(source),config);});
function activationFixture({enabled=true,version='1.5.2',active=true,generation=13,validSource=true}={}){
 const {Grid}=gridClasses();class Source{_getPolygonConfiguration(){return {boundaryShapes:[]};}}
 const vendor={...helper,AuraPointEffectSource:validSource?Source:class {},updateAllVisualizations(){}};
 let loads=0;const warnings=[];const env={...envPixi,foundry:{grid:{SquareGrid:Grid}},game:{release:{generation},user:{isGM:true},settings:{get:()=>enabled},modules:{get:()=>({version,active})}},ui:{notifications:{warn:m=>warnings.push(m)}}};
 return {env,Grid,Source,warnings,loadVendor:async()=>{loads++;return vendor;},get loads(){return loads;}};
}
test('paired activation enables both only after the actual stack probe',async()=>{const f=activationFixture();const installed=await activateIndependentAura({...f,helperURL});assert.ok(installed);assert.ok(installed.distancePatch.isInstalled());assert.ok(installed.visualPatch.isInstalled());installed.disable();assert.equal(Object.hasOwn(f.Grid.prototype,'measurePath'),false);});
test('disabled setting and incompatible vendor/version skip all vendor imports',async()=>{for(const options of [{enabled:false},{version:'1.5.3'},{active:false},{generation:14}]){const f=activationFixture(options);assert.equal(await activateIndependentAura({...f,helperURL}),null);assert.equal(f.loads,0);assert.equal(Object.hasOwn(f.Grid.prototype,'measurePath'),false);}});
test('failed caller probe rolls back both patches and warns',async()=>{const f=activationFixture();const original=f.Source.prototype._getPolygonConfiguration;assert.equal(await activateIndependentAura({...f,helperURL:'https://wrong/helper.mjs'}),null);assert.equal(Object.hasOwn(f.Grid.prototype,'measurePath'),false);assert.equal(f.Source.prototype._getPolygonConfiguration,original);assert.equal(f.warnings.length,1);});
test('failed visualization installation restores already installed distance patch',async()=>{const f=activationFixture({validSource:false});assert.equal(await activateIndependentAura({...f,helperURL}),null);assert.equal(Object.hasOwn(f.Grid.prototype,'measurePath'),false);assert.equal(f.warnings.length,1);});
test('new setting defaults off; old setting retained but hidden; world and reload',()=>{const settings=[];registerSettings({settings:{register:(...args)=>settings.push(args)}});assert.equal(settings.length,2);const old=settings.find(s=>s[1]===LEGACY_SETTING),current=settings.find(s=>s[1]===SETTING);assert.equal(old[2].config,false);assert.equal(current[2].config,true);assert.equal(current[2].scope,'world');assert.equal(current[2].default,false);assert.equal(current[2].requiresReload,true);});
test('module registers init even when game is not yet available at evaluation',async()=>{const cb=new Map();const previous=globalThis.Hooks;globalThis.Hooks={once:(key,fn)=>cb.set(key,fn)};try{await import('../scripts/independent-aura-distance.mjs?early-hook-test');assert.ok(cb.has('init'));assert.ok(cb.has('setup'));assert.ok(cb.has('ready'));const registered=[];globalThis.game={settings:{register:(...a)=>registered.push(a)}};cb.get('init')();assert.equal(registered.length,2);}finally{delete globalThis.game;if(previous)globalThis.Hooks=previous;else delete globalThis.Hooks;}});
