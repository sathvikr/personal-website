import * as THREE from './three.module.js';
import { findHitTarget } from './hit-detection.mjs';

/** Small, friendly practice props at the plaza edge. All progress belongs to
 * the game controller; these targets are ready again on the very next attack. */
export function createCombatWorld(scene,{colliders:worldColliders=[]}={}) {
  const group=new THREE.Group();group.name='Plaza practice';scene.add(group);
  const ownColliders=[];
  const targets=[
    {id:'practice-west',name:'West practice dummy',x:-8,y:0.14,z:3,radius:0.31,height:1.65},
    {id:'practice-east',name:'East practice dummy',x:8,y:0.14,z:3,radius:0.31,height:1.65},
    {id:'practice-garden',name:'Garden practice dummy',x:12.7,y:0.14,z:-8,radius:0.31,height:1.65},
  ];
  const wood=new THREE.MeshStandardMaterial({color:0x896847,roughness:0.95});
  const endGrain=new THREE.MeshStandardMaterial({color:0xb39164,roughness:1});
  const indigo=new THREE.MeshStandardMaterial({color:0x253152,roughness:1});
  const teal=new THREE.MeshStandardMaterial({color:0x46d7c4,roughness:0.9});
  const gold=new THREE.MeshStandardMaterial({color:0xffc55c,roughness:0.75});
  const strawTemplate=new THREE.MeshStandardMaterial({color:0xcbb076,roughness:1,emissive:0xeebc65,emissiveIntensity:0});
  const boxGeometry=new THREE.BoxGeometry(1,1,1);
  const postGeometry=new THREE.CylinderGeometry(0.065,0.08,1.46,7);
  const bodyGeometry=new THREE.CylinderGeometry(0.25,0.31,0.75,10);
  const capGeometry=new THREE.CylinderGeometry(0.18,0.22,0.29,9);
  const wrapGeometry=new THREE.CylinderGeometry(0.305,0.312,0.08,10);
  const discGeometry=new THREE.CircleGeometry(0.20,8);
  const inkGeometry=new THREE.RingGeometry(0.13,0.162,8);
  const centerGeometry=new THREE.CircleGeometry(0.085,4);
  const states=new Map(), targetColliders=new Map();
  function mesh(geometry,material,parent,x,y,z,scaleX=1,scaleY=1,scaleZ=1) {
    const item=new THREE.Mesh(geometry,material);item.position.set(x,y,z);item.scale.set(scaleX,scaleY,scaleZ);
    item.castShadow=true;item.receiveShadow=true;parent.add(item);return item;
  }
  const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=128;
  const context=labelCanvas.getContext('2d');
  context.fillStyle='#253152';context.fillRect(0,0,512,128);
  context.strokeStyle='#46d7c4';context.lineWidth=3;context.strokeRect(8,8,496,112);
  context.fillStyle='#f1e5c9';context.textAlign='center';context.textBaseline='middle';
  context.font='500 49px Georgia, serif';context.fillText('PRACTICE',256,66);
  const labelTexture=new THREE.CanvasTexture(labelCanvas);labelTexture.colorSpace=THREE.SRGBColorSpace;
  const labelMaterial=new THREE.MeshStandardMaterial({map:labelTexture,roughness:1});
  const labelGeometry=new THREE.PlaneGeometry(0.89,0.23);
  for(const target of targets) {
    const prop=new THREE.Group();prop.position.set(target.x,target.y,target.z);group.add(prop);
    // A low wooden stand, bound straw body and painted bullseye: no NPC face.
    mesh(boxGeometry,wood,prop,0,0.09,0,1.15,0.18,0.23);
    mesh(boxGeometry,endGrain,prop,0,0.1,0,0.23,0.2,0.82);
    const pivot=new THREE.Group();pivot.position.y=0.18;prop.add(pivot);
    mesh(postGeometry,wood,pivot,0,0.73,0);
    mesh(boxGeometry,wood,pivot,0,0.85,0,1.1,0.1,0.11);
    const straw=strawTemplate.clone();
    mesh(bodyGeometry,straw,pivot,0,0.86,0);
    mesh(capGeometry,straw,pivot,0,1.38,0);
    // The upper cloth band follows the taper of the straw bundle.
    mesh(wrapGeometry,indigo,pivot,0,0.58,0);
    mesh(wrapGeometry,indigo,pivot,0,1.13,0,0.86,1,0.86);
    for(const sx of [-1,1])mesh(boxGeometry,indigo,pivot,sx*0.46,0.85,0,0.07,0.15,0.15);
    mesh(discGeometry,indigo,pivot,0,0.85,0.30);
    mesh(inkGeometry,teal,pivot,0,0.85,0.304);
    mesh(centerGeometry,gold,pivot,0,0.85,0.308);
    // Short straw tufts supply a handcrafted silhouette without many triangles.
    for(let i=0;i<5;i++) {
      const tuft=mesh(boxGeometry,endGrain,pivot,(i-2)*0.05,1.56,0.02,0.025,0.14,0.025);
      tuft.rotation.z=(i-2)*0.17;
    }
    mesh(boxGeometry,indigo,prop,0,0.32,0.22,0.98,0.3,0.06);
    mesh(labelGeometry,labelMaterial,prop,0,0.32,0.255);
    const solid={minX:target.x-0.575,maxX:target.x+0.575,minY:target.y,maxY:target.y+target.height,minZ:target.z-0.41,maxZ:target.z+0.41};
    ownColliders.push(solid);targetColliders.set(target.id,solid);
    states.set(target.id,{pivot,straw,flash:0,angleX:0,angleZ:0,velocityX:0,velocityZ:0});
  }
  const hitTargets=targets.map(target=>({...target,collider:targetColliders.get(target.id)}));
  // A fixed particle pool and one instanced draw call avoid allocation on frames.
  const particleCount=24, particles=Array.from({length:particleCount},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0,size:0,spark:false}));
  const chipColor=new THREE.Color(0xf2cf83),sparkColor=new THREE.Color(0x85faff);
  const particleMaterial=new THREE.MeshStandardMaterial({emissive:0x222222,roughness:1});
  const particleMesh=new THREE.InstancedMesh(boxGeometry,particleMaterial,particleCount);
  particleMesh.frustumCulled=false;particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(particleMesh);
  const transform=new THREE.Object3D();
  transform.scale.setScalar(0);transform.updateMatrix();
  for(let i=0;i<particleCount;i++){
    particleMesh.setMatrixAt(i,transform.matrix);
    particleMesh.setColorAt(i,chipColor);
  }
  particleMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  particleMesh.instanceMatrix.needsUpdate=true;
  // A very brief contact ring makes the exact impact readable without covering
  // either fighter. Each slot owns its material so overlapping hits fade apart.
  const impactGeometry=new THREE.RingGeometry(0.065,0.10,16);
  const impacts=Array.from({length:4},()=>{
    const material=new THREE.MeshBasicMaterial({color:0xfff0cb,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});
    const ring=new THREE.Mesh(impactGeometry,material);ring.visible=false;group.add(ring);
    return {ring,age:1,strength:1};
  });
  let nextParticle=0,nextImpact=0,hitCount=0;
  const seenAttacks=new Set();
  function strike(attack) {
    if(!attack) return null;
    if(attack.id!==undefined&&attack.id!==null) {
      if(seenAttacks.has(attack.id))return null;
      seenAttacks.add(attack.id);
      if(seenAttacks.size>128)seenAttacks.delete(seenAttacks.values().next().value);
    }
    const target=findHitTarget(attack,hitTargets,worldColliders);
    if(!target)return null;
    const state=states.get(target.id),distance=Math.hypot(target.x-attack.x,target.z-attack.z)||1;
    const dirX=(target.x-attack.x)/distance,dirZ=(target.z-attack.z)/distance;
    const stage=Number.isFinite(attack.stage)?Math.max(1,Math.min(4,attack.stage)):1;
    const blade=attack.kind==='kunai';
    const strength=(blade&&attack.move==='thrust'?1.18:1)+(stage-1)*0.13;
    // Add momentum instead of restarting a sine wave. A follow-up can interrupt
    // the settling target naturally, and a strike from behind reverses its lean.
    state.velocityX=THREE.MathUtils.clamp(state.velocityX+dirZ*3.2*strength,-6,6);
    state.velocityZ=THREE.MathUtils.clamp(state.velocityZ-dirX*3.2*strength,-6,6);
    state.straw.emissive.setHex(blade?0x63d7ea:0xeebc65);
    state.flash=1;state.straw.emissiveIntensity=0.36;
    const hitY=Math.min(target.y+target.height,Math.max(target.y,attack.y+(attack.strikeHeight??0.85)));
    const hitX=target.x-dirX*0.32, hitZ=target.z-dirZ*0.32;
    const impact=impacts[nextImpact];nextImpact=(nextImpact+1)%impacts.length;
    impact.age=0;impact.strength=strength;
    impact.ring.position.set(hitX-dirX*0.015,hitY,hitZ-dirZ*0.015);
    impact.ring.rotation.set(0,Math.atan2(-dirX,-dirZ),0);
    impact.ring.material.color.setHex(blade?0xbbfaff:0xfff0cb);
    impact.ring.scale.setScalar(0.65);impact.ring.material.opacity=0.8;impact.ring.visible=true;
    // Bias sparks along the blade's diagonal. A thrust bursts radially.
    const sweep=attack.move==='cut'?-1:attack.move==='reverse-cut'?1:0;
    for(let i=0;i<8;i++) {
      particleMesh.setColorAt(nextParticle,blade?sparkColor:chipColor);
      const particle=particles[nextParticle];nextParticle=(nextParticle+1)%particleCount;
      const angle=i*Math.PI/4+hitCount*0.61;
      particle.x=hitX;particle.y=hitY;particle.z=hitZ;particle.spark=blade;
      if(blade) {
        const right=Math.cos(angle)*1.55+sweep*0.8;
        particle.vx=-dirZ*right-dirX*0.65;
        particle.vy=Math.sin(angle)*1.55+sweep*0.8;
        particle.vz=dirX*right-dirZ*0.65;
        particle.life=0.12+(i%3)*0.02;particle.size=0.014;
        continue;
      }
      // Straw chips fan outward from the point of contact, then fall and fade.
      const lateral=Math.cos(angle)*0.65*strength;
      particle.vx=dirZ*lateral-dirX*0.55;
      particle.vy=0.3+Math.sin(angle)*0.55+(i%3)*0.16;
      particle.vz=-dirX*lateral-dirZ*0.55;
      particle.life=0.22+(i%3)*0.04;particle.size=0.022+(i%2)*0.012;
    }
    particleMesh.instanceColor.needsUpdate=true;
    hitCount++;
    return {id:target.id,name:target.name,damage:Number.isFinite(attack.damage)?Math.max(0,attack.damage):1,x:hitX,y:hitY,z:hitZ};
  }
  function update(time,dt=1/60) {
    const delta=Number.isFinite(dt)?Math.max(0,Math.min(dt,0.05)):0;
    // Exact underdamped spring integration is stable across frame rates and
    // keeps the fixed wooden base planted while the post absorbs the blow.
    const damping=7.8,frequency=17;
    const decay=Math.exp(-damping*delta),cos=Math.cos(frequency*delta),sin=Math.sin(frequency*delta);
    for(const state of states.values()) {
      const x=state.angleX,z=state.angleZ;
      const sx=(state.velocityX+damping*x)/frequency,sz=(state.velocityZ+damping*z)/frequency;
      state.angleX=decay*(x*cos+sx*sin);state.angleZ=decay*(z*cos+sz*sin);
      state.velocityX=decay*((-damping*x+frequency*sx)*cos+(-damping*sx-frequency*x)*sin);
      state.velocityZ=decay*((-damping*z+frequency*sz)*cos+(-damping*sz-frequency*z)*sin);
      state.pivot.rotation.x=state.angleX;state.pivot.rotation.z=state.angleZ;
      state.flash=Math.max(0,state.flash-delta*12);
      state.straw.emissiveIntensity=state.flash*state.flash*0.36;
    }
    for(const impact of impacts) {
      if(impact.age>=0.16)continue;
      impact.age+=delta;
      const progress=Math.min(1,impact.age/0.16);
      impact.ring.scale.setScalar(0.65+progress*2.1*impact.strength);
      impact.ring.material.opacity=(1-progress)*(1-progress)*0.8;
      impact.ring.visible=progress<1;
    }
    for(let i=0;i<particleCount;i++) {
      const particle=particles[i];
      if(particle.life>0) {
        particle.life=Math.max(0,particle.life-delta);
        particle.x+=particle.vx*delta;particle.y+=particle.vy*delta;particle.z+=particle.vz*delta;
        particle.vy-=3*delta;
        transform.position.set(particle.x,particle.y,particle.z);
        const size=particle.size*Math.min(1,particle.life*8);
        if(particle.spark) {
          transform.lookAt(particle.x+particle.vx,particle.y+particle.vy,particle.z+particle.vz);
          transform.scale.set(size,size,size*5);
        } else {
          transform.rotation.set(particle.life*4,i,particle.life*6);
          transform.scale.setScalar(size);
        }
      } else transform.scale.setScalar(0);
      transform.updateMatrix();particleMesh.setMatrixAt(i,transform.matrix);
    }
    particleMesh.instanceMatrix.needsUpdate=true;
  }
  return {colliders:ownColliders,targets,strike,update};
}
