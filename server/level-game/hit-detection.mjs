const EPSILON = 1e-8;
const FACING_COSINE = Math.cos(Math.PI / 3);

// The segment is horizontal at the actual fist height, not the camera height.
// Slab clipping also handles zero-length components and origins inside solids.
function segmentTouchesBox(x,y,z,dx,dz,box) {
  if(y < box.minY || y > box.maxY) return false;
  let enter=0, exit=1;
  for(const [origin,direction,min,max] of [[x,dx,box.minX,box.maxX],[z,dz,box.minZ,box.maxZ]]) {
    if(Math.abs(direction)<EPSILON) {
      if(origin < min || origin > max) return false;
    } else {
      let a=(min-origin)/direction, b=(max-origin)/direction;
      if(a>b) [a,b]=[b,a];
      enter=Math.max(enter,a);exit=Math.min(exit,b);
      if(enter>exit) return false;
    }
  }
  return exit>=0 && enter<=1;
}

/** Returns one nearest visible target. x/y/z are the player's base position;
 * strikeHeight is measured above that base (0.85m for the small default avatar).
 * A target may reference its own collider so that its shell does not occlude it.
 */
export function findHitTarget({x,y,z,yaw,reach,strikeHeight=0.85},targets=[],blockers=[]) {
  if(![x,y,z,yaw,reach,strikeHeight].every(Number.isFinite)||reach<0) return null;
  const hitY=y+strikeHeight, forwardX=-Math.sin(yaw), forwardZ=-Math.cos(yaw);
  let nearest=null, nearestDistance=Infinity;
  for(const target of targets) {
    if(![target.x,target.y,target.z,target.radius,target.height].every(Number.isFinite)||target.radius<0||target.height<=0) continue;
    if(hitY<target.y-EPSILON||hitY>target.y+target.height+EPSILON) continue;
    const dx=target.x-x, dz=target.z-z, distance=Math.hypot(dx,dz);
    if(distance>reach+target.radius+EPSILON||distance>=nearestDistance) continue;
    if(distance>EPSILON&&(dx*forwardX+dz*forwardZ)/distance<FACING_COSINE) continue;
    if(blockers.some(box=>box!==target.collider&&segmentTouchesBox(x,hitY,z,dx,dz,box))) continue;
    nearest=target;nearestDistance=distance;
  }
  return nearest;
}
