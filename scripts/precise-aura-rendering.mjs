// Coast Forge optional visual-only compatibility patch for Aura Effects 1.5.2.
// Source review: scripts/AuraPointEffectSource.mjs, auraVisualization.mjs, helpers.mjs
// No aura effect, actor, item, token document, movement or combat writes.
export const MODULE_ID = 'coast-forge-importer';
export const SETTING = 'preciseAuraRendering';
const PATCHED = Symbol.for('coast-forge-importer.preciseAuraRendering');
const WARNED = new Set();
function warnOnce(key, error) {
  if (WARNED.has(key)) return;
  WARNED.add(key);
  console.warn('[Coast Forge] Precise Aura Rendering: ' + key, error ?? '');
}

// A circle for one occupied cell; a sampled union of equal-radius circles for
// larger footprints when all circles contain the drawing origin. This condition
// guarantees a single star-shaped boundary. Otherwise keep the native rendering.
// Every vertex belongs to the true union (no artificial expansion).
export function preciseBoundary({origin, centers, radius, Circle, Polygon, samples = 720}) {
  const validPoint = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
  if (!validPoint(origin) || !Array.isArray(centers) || !centers.length || !centers.every(validPoint)
      || !Number.isFinite(radius) || radius <= 0) return null;
  if (centers.length === 1) {
    // Native wall sweep is anchored at origin; avoid unsupported offset shapes
    // whose center is too far from the origin to contain it.
    if (Math.hypot(centers[0].x-origin.x, centers[0].y-origin.y) > radius) return null;
    return new Circle(centers[0].x, centers[0].y, radius);
  }
  if (centers.length > 100 || !Number.isInteger(samples) || samples < 36 || samples > 1440) return null;
  const relative = centers.map(p => ({x:p.x-origin.x, y:p.y-origin.y}));
  const r2 = radius * radius;
  if (relative.some(p => p.x*p.x+p.y*p.y >= r2)) return null;
  const points = [];
  for (let i=0; i<samples; i++) {
    const angle = 2*Math.PI*i/samples;
    const ux=Math.cos(angle), uy=Math.sin(angle);
    let edge=0;
    for (const p of relative) {
      const along=p.x*ux+p.y*uy;
      const across=p.x*uy-p.y*ux;
      edge=Math.max(edge, along+Math.sqrt(Math.max(0, r2-across*across)));
    }
    points.push(origin.x+edge*ux, origin.y+edge*uy);
  }
  return new Polygon(points);
}

export function correctedBoundary(source, config, env=globalThis) {
  const {game, canvas, PIXI, CONST} = env;
  if (game.settings.get('core','gridDiagonals') !== 1 ||
      !game.settings.get('auraeffects','exactCircles')) return null;
  const doc = source.object?.document;
  const grid = doc?.parent?.grid;
  if (!grid || grid.type !== CONST?.GRID_TYPES?.SQUARE || grid.isGridless) return null;
  if (!PIXI?.Circle || !PIXI?.Polygon || !Array.isArray(config?.boundaryShapes) ||
      !(config.boundaryShapes[0] instanceof PIXI.Circle)) return null;
  if (typeof doc.getOccupiedGridSpaceOffsets !== 'function' ||
      typeof grid.getCenterPoint !== 'function' || typeof doc.getCenterPoint !== 'function') return null;
  const origin=source.origin;
  const docCenter=doc.getCenterPoint();
  if (![origin?.x,origin?.y,docCenter?.x,docCenter?.y].every(Number.isFinite)) return null;
  // Match native aura animation by translating cell centers from document position
  // to the current visual origin; at rest these are identical coordinate systems.
  const centers=Array.from(doc.getOccupiedGridSpaceOffsets(), offset => {
    const p=grid.getCenterPoint(offset);
    return {x:p.x+origin.x-docCenter.x, y:p.y+origin.y-docCenter.y};
  });
  return preciseBoundary({origin, centers, radius:source.radius, Circle:PIXI.Circle, Polygon:PIXI.Polygon});
}

export function installVisualPatch(SourceClass, env=globalThis) {
  const proto=SourceClass?.prototype;
  if (!proto) return false;
  const descriptor=Object.getOwnPropertyDescriptor(proto,'_getPolygonConfiguration');
  const original=descriptor?.value;
  if (typeof original !== 'function' || !descriptor.configurable) return false;
  if (original[PATCHED]) return true;
  function wrapped(...args) {
    // Native failures must still surface; only our optional correction fails open.
    const config=original.apply(this,args);
    try {
      if (!env.game.settings.get(MODULE_ID,SETTING)) return config;
      const boundary=correctedBoundary(this,config,env);
      if (!boundary) return config;
      // Do not change radius, source, backend, collision shapes or other fields.
      // Native _createShapes will still append its wall-collision polygons.
      return {...config, boundaryShapes:[boundary,...config.boundaryShapes.slice(1)]};
    } catch (error) {
      warnOnce('unsupported rendering state; original visualization retained',error);
      return config;
    }
  }
  Object.defineProperty(wrapped,PATCHED,{value:true});
  Object.defineProperty(proto,'_getPolygonConfiguration',{...descriptor,value:wrapped});
  return true;
}

if (globalThis.Hooks && globalThis.game) {
  Hooks.once('init', () => {
    game.settings.register(MODULE_ID, SETTING, {
      name:'Precise Aura Rendering',
      hint:'Experimental visual-only correction for Aura Effects 1.5.2 on square grids using Exact diagonals and circular auras. Unsupported shapes keep native rendering. Requires reload. Does not change applied effects, distances, walls, or combat rules.',
      scope:'world',config:true,type:Boolean,default:false,requiresReload:true
    });
  });
  Hooks.once('ready', async () => {
    try {
      if (!game.settings.get(MODULE_ID,SETTING)) return;
      const dependency=game.modules.get('auraeffects');
      if (String(game.release?.generation) !== '13' || !dependency?.active || dependency.version !== '1.5.2') {
        warnOnce('requires active Aura Effects 1.5.2 and Foundry v13; native rendering retained');
        return;
      }
      const path=new URL('../../auraeffects/scripts/AuraPointEffectSource.mjs',import.meta.url);
      const {AuraPointEffectSource}=await import(path.href);
      if (!installVisualPatch(AuraPointEffectSource)) {
        warnOnce('drawing method unavailable; native rendering retained');
        return;
      }
      console.info('[Coast Forge] Precise Aura Rendering enabled (visual only).');
      // Existing canvas may have drawn before the ready hook. Refresh via the
      // vendor's own visual-only function. Future draws use the wrapper naturally.
      if (globalThis.canvas?.ready && canvas.effects?.auraEffects) {
        const visualPath=new URL('../../auraeffects/scripts/auraVisualization.mjs',import.meta.url);
        const {updateAllVisualizations}=await import(visualPath.href);
        if (typeof updateAllVisualizations==='function') updateAllVisualizations();
      }
    } catch(error) { warnOnce('initialization/refresh failed',error); }
  });
}
