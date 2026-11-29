// Independent test double, not a copy of the vendor. The same private-call
// names and exported entrypoint deliberately exercise real V8 stack frames.
function getDistance(grid,a,b,blocked){
  if(blocked?.(a,b)) return Infinity;
  return grid.measurePath([a,b]).distance;
}
export function getTokenToTokenDistance(a,b,{originA={},originB={},blocked}={}){
  const grid=a.parent.grid;
  const points=(t,origin)=>t.getOccupiedGridSpaceOffsets(origin).map(o=>({...grid.getCenterPoint(o),elevation:origin.elevation??t.elevation??0}));
  let nearest=Infinity;
  for(const p of points(a,originA))for(const q of points(b,originB))nearest=Math.min(nearest,getDistance(grid,p,q,blocked));
  return nearest;
}
export function ordinaryCaller(grid,a,b){return getDistance(grid,a,b);}
