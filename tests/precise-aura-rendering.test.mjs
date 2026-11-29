import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preciseBoundary,correctedBoundary,installVisualPatch} from '../scripts/precise-aura-rendering.mjs';
class Circle {constructor(x,y,radius){Object.assign(this,{x,y,radius});}}
class Polygon {constructor(points){this.points=points;}}
const origin={x:0,y:0};
const build=(centers,radius)=>preciseBoundary({origin,centers,radius,Circle,Polygon});
const centers=[{x:-50,y:-50},{x:50,y:-50},{x:-50,y:50},{x:50,y:50}];
function env({enabled=true,diagonal=1,exact=true,type=1,gridless=false}={}) {
  const grid={type,isGridless:gridless,getCenterPoint:p=>p};
  const doc={parent:{grid},getCenterPoint:()=>origin,getOccupiedGridSpaceOffsets:()=>[origin]};
  const source={origin,radius:1200,object:{document:doc}};
  const config={radius:1250,source:'unchanged',boundaryShapes:[new Circle(0,0,1250),'walls']};
  return {source,config,environment:{PIXI:{Circle,Polygon},CONST:{GRID_TYPES:{SQUARE:1}},game:{settings:{get:(mod,key)=>mod==='core'?diagonal:mod==='auraeffects'?exact:enabled}}}};
}
test('60 feet on 100px/5ft square grid is exactly 1200px, not 1250',()=>{
 const c=build([origin],1200); assert.equal(c.radius,1200); assert.ok(62*20>c.radius); assert.ok(60*20<=c.radius);
});
test('2x2 source extends by occupied cell center, not token external radius',()=>{
 const p=build(centers,1200); assert.ok(p instanceof Polygon); assert.ok(Math.abs(p.points[0]-(50+Math.sqrt(1200**2-50**2)))<1e-8);
});
test('all sampled 2x2 vertices lie on union boundary',()=>{
 const p=build(centers,1200).points; for(let i=0;i<p.length;i+=2){const d=Math.min(...centers.map(c=>Math.hypot(c.x-p[i],c.y-p[i+1])));assert.ok(Math.abs(d-1200)<1e-8);}
});
test('3x3 footprint with 10ft radius is supported',()=>{const c=[];for(let x=-100;x<=100;x+=100)for(let y=-100;y<=100;y+=100)c.push({x,y});assert.ok(build(c,200) instanceof Polygon);});
test('small radius relative to large footprint returns fallback',()=>assert.equal(build(centers,50),null));
test('invalid/zero radius returns fallback',()=>{for(const r of [0,-1,NaN,Infinity]) assert.equal(build([origin],r),null);});
test('invalid positions and oversized footprint return fallback',()=>{assert.equal(build([{x:NaN,y:1}],10),null);assert.equal(build(Array(101).fill(origin),10),null);});
test('correct boundary replaces only exact square circle',()=>{const {source,config,environment}=env();assert.equal(correctedBoundary(source,config,environment).radius,1200);});
test('non-exact or non-circular settings retain original',()=>{for(const options of [{diagonal:0},{exact:false}]){const {source,config,environment}=env(options);assert.equal(correctedBoundary(source,config,environment),null);}});
test('gridless and hex retain original',()=>{for(const options of [{gridless:true},{type:2}]){const {source,config,environment}=env(options);assert.equal(correctedBoundary(source,config,environment),null);}});
test('unexpected vendor boundary or missing API retains original',()=>{const {source,config,environment}=env();assert.equal(correctedBoundary(source,{boundaryShapes:[{}]},environment),null);delete source.object.document.getCenterPoint;assert.equal(correctedBoundary(source,config,environment),null);});
test('visual position follows animation',()=>{const {source,config,environment}=env();source.origin={x:250,y:100};const c=correctedBoundary(source,config,environment);assert.deepEqual([c.x,c.y],[250,100]);});
test('wrapper preserves collision entries, radius and source; no input mutation',()=>{const {source,config,environment}=env();class S{_getPolygonConfiguration(){return config;}}assert.ok(installVisualPatch(S,environment));const result=S.prototype._getPolygonConfiguration.call(source);assert.equal(result.boundaryShapes[0].radius,1200);assert.equal(result.boundaryShapes[1],'walls');assert.equal(result.radius,1250);assert.equal(result.source,'unchanged');assert.equal(config.boundaryShapes[0].radius,1250);});
test('disabled setting returns original object and wrapper is idempotent',()=>{const {source,config,environment}=env({enabled:false});class S{_getPolygonConfiguration(){return config;}}assert.ok(installVisualPatch(S,environment));const f=S.prototype._getPolygonConfiguration;assert.ok(installVisualPatch(S,environment));assert.equal(S.prototype._getPolygonConfiguration,f);assert.equal(f.call(source),config);});
test('missing method does not patch',()=>assert.equal(installVisualPatch(class {},{}),false));
test('native rendering exceptions still propagate',()=>{class S{_getPolygonConfiguration(){throw Error('native');}}assert.ok(installVisualPatch(S,{}));assert.throws(()=>new S()._getPolygonConfiguration(),/native/);});
test('patch error falls back to original',()=>{const {source,config,environment}=env();environment.game.settings.get=()=>{throw Error('mock');};class S{_getPolygonConfiguration(){return config;}}assert.ok(installVisualPatch(S,environment));assert.equal(S.prototype._getPolygonConfiguration.call(source),config);});
