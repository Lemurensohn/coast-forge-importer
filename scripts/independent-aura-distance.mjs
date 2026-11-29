// Coast Forge 0.2.5. Optional Aura Effects 1.5.2 compatibility.
// This is not a Foundry distance-rule change. Native Aura Effects remains the
// owner of filters, wall tests, effect distribution and document changes.
export const MODULE_ID = 'coast-forge-importer';
export const SETTING = 'independentAuraDistance';
export const LEGACY_SETTING = 'preciseAuraRendering';
const VENDOR_VERSION = '1.5.2';
const FORGE_HELPER_URL = `https://assets.forge-vtt.com/bazaar/modules/auraeffects/${VENDOR_VERSION}/scripts/helpers.mjs`;

// Forge redirects Bazaar imports from the world URL to a versioned CDN URL.
// Trust only the precise pinned vendor path, and only for a Forge world route.
// Never accept a generic filename, arbitrary CDN, or other vendor version.
export function helperURLCandidates(helperURL) {
  if (typeof helperURL !== 'string' || !helperURL) return [];
  const urls=[helperURL];
  try {
    const u=new URL(helperURL);
    if(u.protocol==='https:' && u.hostname.endsWith('.forge-vtt.com') &&
       !u.port && !u.username && !u.password && !u.search && !u.hash &&
       u.pathname.endsWith('/modules/auraeffects/scripts/helpers.mjs')) urls.push(FORGE_HELPER_URL);
  } catch { /* local test/import URL retained unchanged */ }
  return [...new Set(urls)];
}

export function resolveHelperRoute(env=globalThis, moduleURL=import.meta.url) {
  const route=env.foundry?.utils?.getRoute;
  if(typeof route==='function' && env.location?.origin) {
    return new URL(env.foundry.utils.getRoute('modules/auraeffects/scripts/helpers.mjs'),env.location.origin).href;
  }
  return new URL('../../auraeffects/scripts/helpers.mjs',moduleURL).href;
}
const warned = new Set();
const number = Number.isFinite;
const point = p => number(p?.x) && number(p?.y);
function warnOnce(message, error) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn('[Coast Forge] Independent Aura Distance: ' + message, error ?? '');
}

// The vendor's private distance function reads only the returned .distance.
// Native wall collision is performed BEFORE this measurement, not here.
export function euclideanDistance(grid, a, b) {
  if (!point(a) || !point(b) || !number(a.elevation) || !number(b.elevation) ||
      !number(grid?.distance) || grid.distance <= 0 || !number(grid?.size) || grid.size <= 0) return null;
  const scale = grid.distance / grid.size;
  return Math.hypot((b.x-a.x)*scale, (b.y-a.y)*scale, b.elevation-a.elevation);
}

// JS module imports are immutable: the helper cannot be reassigned. Match
// only the immediate private helper call AND its token-distance parent from
// the exact installed vendor URL (or pinned Forge CDN alias). Unknown stacks always use native distance.
function frameMatches(line, fn, url) {
  if (typeof line !== 'string') return false;
  const s = line.trim();
  const chrome = s.match(/^at\s+(?:[\w$.]+\.)?([\w$]+)\s+\((.+):\d+:\d+\)$/);
  const firefox = s.match(/^(?:[\w$.]+\.)?([\w$]+)@(.+):\d+:\d+$/);
  const m = chrome ?? firefox;
  return !!m && m[1] === fn && m[2] === url;
}
export function matchedAuraHelperURL(stack, helperURL) {
  if (typeof stack !== 'string') return null;
  const lines=stack.split('\n').map(s=>s.trim()).filter(Boolean);
  if (lines[0] === 'Error' || lines[0]?.startsWith('Error:')) lines.shift();
  // Capture is in the wrapper itself; frame 0 is the wrapper. Both frames
  // must be from the SAME permitted helper module, never mixed origins.
  return helperURLCandidates(helperURL).find(url=>
    frameMatches(lines[1], 'getDistance', url) &&
    frameMatches(lines[2], 'getTokenToTokenDistance', url)) ?? null;
}
export function isAuraMeasurement(stack, helperURL) {
  return matchedAuraHelperURL(stack,helperURL)!==null;
}

export function installDistancePatch(SquareGrid, helperURL, {isEnabled=()=>true, stack=()=>null}={}) {
  const proto=SquareGrid?.prototype;
  if (!proto || typeof proto.measurePath !== 'function') return null;
  const descriptor=Object.getOwnPropertyDescriptor(proto,'measurePath');
  if (descriptor && (!descriptor.configurable || typeof descriptor.value !== 'function')) return null;
  if (!descriptor && !Object.isExtensible(proto)) return null;
  // For inherited methods, resolve the parent at call time to respect any
  // later wrapper on the base class (including other modules).
  const nativeCall=(self,args)=>{
    const fn=descriptor?.value ?? Reflect.get(Object.getPrototypeOf(proto),'measurePath',self);
    return Reflect.apply(fn,self,args);
  };
  let hits=0, matchedHelperURL=null;
  function coastAuraMeasurePath(...args) {
    try {
      const [waypoints]=args;
      if (isEnabled() && this.type===1 && !this.isGridless && args.length===1 &&
          Array.isArray(waypoints) && waypoints.length===2) {
        const distance=euclideanDistance(this,waypoints[0],waypoints[1]);
        const matched=distance!==null && number(distance)
          ? matchedAuraHelperURL(stack() ?? new Error().stack,helperURL) : null;
        if (matched) {
          matchedHelperURL=matched;
          hits++;
          return {distance}; // Only this private vendor call reads the result.
        }
      }
    } catch (error) {warnOnce('measurement guard failed; using native measurement',error);}
    return nativeCall(this,args);
  }
  Object.defineProperty(proto,'measurePath',descriptor ? {...descriptor,value:coastAuraMeasurePath} : {
    value:coastAuraMeasurePath,configurable:true,writable:true,enumerable:false
  });
  return {
    get hits(){return hits;},
    get matchedHelperURL(){return matchedHelperURL;},
    isInstalled:()=>proto.measurePath===coastAuraMeasurePath,
    restore(){
      if (proto.measurePath!==coastAuraMeasurePath) return false;
      if (descriptor) Object.defineProperty(proto,'measurePath',descriptor);
      else delete proto.measurePath;
      return true;
    }
  };
}

// Planar union of discs about occupied source cell centers. The native sweep
// expects one boundary around its origin. When the footprint/radius cannot
// produce such a boundary, do not manufacture a misleading polygon.
// Multiple cells: sampled contour; individual circular arcs are approximated.
export function auraBoundary({origin,centers,radius,Circle,Polygon,samples=720}) {
  if (!point(origin) || !Array.isArray(centers) || !centers.length || centers.length>100 ||
      !centers.every(point) || !number(radius) || radius<=0 ||
      !Number.isInteger(samples) || samples<36 || samples>1440) return null;
  if (centers.length===1) {
    if (Math.hypot(centers[0].x-origin.x,centers[0].y-origin.y)>radius) return null;
    return new Circle(centers[0].x,centers[0].y,radius);
  }
  const relative=centers.map(p=>({x:p.x-origin.x,y:p.y-origin.y}));
  const r2=radius*radius;
  const allContain=relative.every(p=>p.x*p.x+p.y*p.y<=r2);
  const eps=Math.max(1,radius)*1e-8;
  const points=[];
  for(let i=0;i<samples;i++) {
    const angle=2*Math.PI*i/samples, ux=Math.cos(angle),uy=Math.sin(angle);
    let edge=0;
    const intervals=[];
    for (const p of relative) {
      const along=p.x*ux+p.y*uy, across=p.x*uy-p.y*ux;
      if (Math.abs(across)>radius+eps) continue;
      const half=Math.sqrt(Math.max(0,r2-across*across));
      const end=along+half;
      if(end<0) continue;
      if(allContain) edge=Math.max(edge,end);
      else intervals.push([Math.max(0,along-half),end]);
    }
    if(!allContain) {
      intervals.sort((a,b)=>a[0]-b[0]);
      if(!intervals.length || intervals[0][0]>eps) return null;
      for(const [start,end] of intervals){
        if(start>edge+eps) return null;
        edge=Math.max(edge,end);
      }
    }
    if(edge<=eps) return null;
    points.push(origin.x+edge*ux,origin.y+edge*uy);
  }
  return new Polygon(points);
}

export function correctedBoundary(source, config, env=globalThis) {
  const doc=source.object?.document,grid=doc?.parent?.grid;
  if(!grid || grid.type!==1 || grid.isGridless || !env.PIXI?.Circle || !env.PIXI?.Polygon ||
     !Array.isArray(config?.boundaryShapes) || !config.boundaryShapes.length ||
     typeof doc.getOccupiedGridSpaceOffsets!=='function' || typeof grid.getCenterPoint!=='function' ||
     typeof doc.getCenterPoint!=='function') return null;
  const origin=source.origin,docCenter=doc.getCenterPoint();
  if(!point(origin)||!point(docCenter)) return null;
  const centers=Array.from(doc.getOccupiedGridSpaceOffsets(), offset=>{
    const p=grid.getCenterPoint(offset);
    return {x:p.x+origin.x-docCenter.x,y:p.y+origin.y-docCenter.y};
  });
  // The actual data-model radius is in scene units. Use the same grid scale as
  // the mechanical distance, not externalRadius or the native diagonal rule.
  const distance=source.effect?.system?.distance;
  const radius=number(distance) && distance>0 && number(grid.size) && grid.size>0 && number(grid.distance) && grid.distance>0
    ? distance*grid.size/grid.distance : source.radius;
  return auraBoundary({origin,centers,radius,Circle:env.PIXI.Circle,Polygon:env.PIXI.Polygon});
}

export function installVisualPatch(SourceClass, env=globalThis, isEnabled=()=>true) {
  const proto=SourceClass?.prototype,descriptor=proto&&Object.getOwnPropertyDescriptor(proto,'_getPolygonConfiguration');
  if(!descriptor?.configurable || typeof descriptor.value!=='function') return null;
  const original=descriptor.value;
  function wrapped(...args){
    const config=original.apply(this,args);
    try {
      if(!isEnabled()) return config;
      const boundary=correctedBoundary(this,config,env);
      if(!boundary) {
        if(this.object?.document?.parent?.grid?.type===1 && this.radius>0)
          warnOnce('unsupported footprint/radius; native visual retained (range may differ)');
        return config;
      }
      // Keep native walls, masking, opacity, color and lifecycle. The original
      // sweep radius remains an upper search bound, not the drawn boundary.
      return {...config,boundaryShapes:[boundary,...config.boundaryShapes.slice(1)]};
    } catch(error){warnOnce('visual guard failed; using original visualization',error);return config;}
  }
  Object.defineProperty(proto,'_getPolygonConfiguration',{...descriptor,value:wrapped});
  return {
    isInstalled:()=>proto._getPolygonConfiguration===wrapped,
    restore(){if(proto._getPolygonConfiguration!==wrapped)return false;Object.defineProperty(proto,'_getPolygonConfiguration',descriptor);return true;}
  };
}

// Test real vendor and Foundry methods in each client's browser at startup.
// No documents are created, moved, modified, or deleted by this probe.
export function probeDistance(SquareGrid, helper, patch, grid=new SquareGrid({size:100,distance:5,diagonals:0})) {
  if(typeof helper!=='function') throw Error('vendor distance export missing');
  const scene={grid};
  const a={i:0,j:0}, b={i:6,j:10};
  const token=(offset,elevation)=>({parent:scene,elevation,getOccupiedGridSpaceOffsets:()=>[offset],object:{externalRadius:50}});
  const src=token(a,0), dst=token(b,0);
  const p={...grid.getCenterPoint(a),elevation:0},q={...grid.getCenterPoint(b),elevation:0};
  const n=patch.hits;
  const ordinary=grid.measurePath([p,q]).distance;
  if(patch.hits!==n || !number(ordinary) || Math.abs(ordinary-50)>1e-6) throw Error('ordinary movement probe failed');
  const actual=helper(src,dst,{collisionTypes:[]});
  if(patch.hits!==n+1 || !number(actual) || Math.abs(actual-Math.hypot(50,30))>1e-6) throw Error(`vendor caller/2D probe failed (actual=${actual}, expected=${Math.hypot(50,30)}, hits=${patch.hits-n})`);
  const elevated=helper(src,token(b,15),{collisionTypes:[]});
  if(patch.hits!==n+2 || !number(elevated) || Math.abs(elevated-Math.hypot(50,30,15))>1e-6) throw Error('vendor 3D probe failed');
  const ordinaryAfter=grid.measurePath([p,q]).distance;
  if(!number(ordinaryAfter) || Math.abs(ordinaryAfter-ordinary)>1e-6 || patch.hits!==n+2) throw Error('ordinary ruler probe failed');
  return true;
}

export async function activateIndependentAura({env=globalThis,loadVendor,loadVisual,helperURL}={}) {
  const {game,foundry}=env;
  if(!game.settings.get(MODULE_ID,SETTING)) return null;
  const dep=game.modules.get('auraeffects');
  if(String(game.release?.generation)!=='13'||!dep?.active||dep.version!==VENDOR_VERSION){
    warnOnce('requires Foundry v13 and active Aura Effects 1.5.2; original behavior retained');
    env.ui?.notifications?.warn?.('Coast Forge: Independent Aura Distance is unsupported on this client. Tell the GM; original behavior retained.');return null;
  }
  let distancePatch,visualPatch;
  let active=false,probing=false;
  try {
    const vendor=await loadVendor();
    const SquareGrid=foundry?.grid?.SquareGrid;
    if(typeof SquareGrid!=='function'||
       typeof env.PIXI?.Circle!=='function'||typeof env.PIXI?.Polygon!=='function') throw Error('vendor/Foundry graphics API missing');
    const enabled=()=>active||probing;
    distancePatch=installDistancePatch(SquareGrid,helperURL,{isEnabled:enabled});
    if(!distancePatch) throw Error('distance wrapper unavailable');
    probing=true;
    probeDistance(SquareGrid,vendor.getTokenToTokenDistance,distancePatch);
    probing=false;
    // Use the actual browser-resolved helper URL observed by the successful
    // probe to import sibling modules. Avoid patching a separate class
    // instance loaded via an alternate redirect URL on Forge.
    const visualVendor=loadVisual ? await loadVisual(distancePatch.matchedHelperURL) : vendor;
    if(typeof visualVendor?.updateAllVisualizations!=='function') throw Error('vendor visualization API missing');
    visualPatch=installVisualPatch(visualVendor.AuraPointEffectSource,env,()=>active);
    if(!visualPatch) throw Error('visual wrapper unavailable');
    active=true;
    console.info('[Coast Forge] Independent Aura Distance enabled; live distance probe passed.', distancePatch.matchedHelperURL);
    return {distancePatch,visualPatch,refresh:visualVendor.updateAllVisualizations,
      verify:()=>probeDistance(SquareGrid,vendor.getTokenToTokenDistance,distancePatch),
      disable(){active=false;visualPatch.restore();distancePatch.restore();}};
  }catch(error){
    probing=false;active=false;visualPatch?.restore();distancePatch?.restore();
    warnOnce('startup probe/installation failed; both patches disabled',error);
    env.ui?.notifications?.warn?.('Coast Forge: Independent Aura Distance failed its startup check on this client. Tell the GM; disable the option and reload all clients. See console.');
    return null;
  }
}

export function registerSettings(game){
  // Retain legacy setting key for existing worlds, but do not load v0.2.3's
  // visual-only runtime (it cannot match all native range geometries).
  game.settings.register(MODULE_ID,LEGACY_SETTING,{name:'Precise Aura Rendering (legacy)',scope:'world',config:false,type:Boolean,default:false,requiresReload:true});
  game.settings.register(MODULE_ID,SETTING,{
    name:'Independent Aura Distance (Experimental)',
    hint:'Opt-in: use Euclidean aura distance and matching circular visualization on square grids (Aura Effects 1.5.2 only). Does not change normal movement or ruler distances. Reload every client. Toggle existing aura sources off/on to recalculate recipients.',
    scope:'world',config:true,type:Boolean,default:false,requiresReload:true
  });
}

// Do not require game to exist at ES-module evaluation time (Foundry startup).
if(globalThis.Hooks){
  Hooks.once('init',()=>registerSettings(globalThis.game));
  // Start loading before the canvas if possible; ready refreshes any existing
  // visuals. The startup promise is shared and activation is never repeated.
  let pending;
  const start=()=>pending??=(async()=>{
    const helperURL=resolveHelperRoute();
    return activateIndependentAura({helperURL,
      loadVendor:()=>import(helperURL),
      loadVisual:async matchedURL=>{
        const [source,visual]=await Promise.all([
          import(new URL('./AuraPointEffectSource.mjs',matchedURL).href),
          import(new URL('./auraVisualization.mjs',matchedURL).href)
        ]);
        return {...source,...visual};
      }
    });
  })().catch(error=>{warnOnce('startup failed; original behavior retained',error);return null;});
  Hooks.once('setup',()=>{void start();});
  Hooks.once('ready',async()=>{
    try{
      const installed=await start();
      if(!installed)return;
      if(!installed.distancePatch.isInstalled()||!installed.visualPatch.isInstalled()){
        installed.disable();warnOnce('wrapper conflict detected at ready; original behavior retained');
        globalThis.ui?.notifications?.warn?.('Coast Forge: aura wrapper conflict on this client. Disable the option and reload all clients.');return;
      }
      installed.verify();
      if(globalThis.canvas?.ready&&canvas.effects?.auraEffects) installed.refresh();
      console.info('[Coast Forge] Independent Aura Distance ready (0.2.5).');
    }catch(error){
      const installed=await pending?.catch(()=>null);installed?.disable();
      warnOnce('ready refresh failed; both patches disabled',error);
      globalThis.ui?.notifications?.warn?.('Coast Forge: aura compatibility initialization failed. Reload all clients with the setting disabled.');
    }
  });
}
