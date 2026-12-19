import * as THREE from './three.module.js';
import { findHitTarget } from './hit-detection.mjs';

/** Small, friendly practice props at the plaza edge. All progress belongs to
 * the game controller; these targets are ready again on the very next attack. */
export function createCombatWorld(scene,{colliders:worldColliders=[]}={}) {
  const group=new THREE.Group();group.name='Plaza practice';scene.add(group);
  const ownColliders=[];
  const targets=[
    {id:'practice-west',name:'West practice dummy',x:-8,y:0.14,z:3,radius:0.58,height:1.65},
    {id:'practice-east',name:'East practice dummy',x:8,y:0.14,z:3,radius:0.58,height:1.65},
    {id:'practice-garden',name:'Garden practice dummy',x:12.7,y:0.14,z:-8,radius:0.58,height:1.65},
  ];
  const wood=new THREE.MeshStandardMaterial({color:0x896847,roughness:0.95});
  const endGrain=new THREE.MeshStandardMaterial({color:0xb39164,roughness:1});
  const rope=new THREE.MeshStandardMaterial({color:0xa58a55,roughness:1});
  const dark=new THREE.MeshStandardMaterial({color:0x5a6256,roughness:0.95});
  const targetInk=new THREE.MeshStandardMaterial({color:0xb76e51,roughness:1});
  const targetPaper=new THREE.MeshStandardMaterial({color:0xf1dfae,roughness:1});
  const strawTemplate=new THREE.MeshStandardMaterial({color:0xcbb076,roughness:1,emissive:0xeebc65,emissiveIntensity:0});
  const boxGeometry=new THREE.BoxGeometry(1,1,1);
  const postGeometry=new THREE.CylinderGeometry(0.065,0.08,1.46,7);
  const bodyGeometry=new THREE.CylinderGeometry(0.25,0.31,0.75,10);
  const capGeometry=new THREE.CylinderGeometry(0.18,0.22,0.29,9);
  const ringGeometry=new THREE.TorusGeometry(0.29,0.025,4,10);
  const paperGeometry=new THREE.CircleGeometry(0.2,16);
  const inkGeometry=new THREE.RingGeometry(0.09,0.12,16);
  const centerGeometry=new THREE.CircleGeometry(0.04,12);
  const states=new Map(), targetColliders=new Map();
  function mesh(geometry,material,parent,x,y,z,scaleX=1,scaleY=1,scaleZ=1) {
    const item=new THREE.Mesh(geometry,material);item.position.set(x,y,z);item.scale.set(scaleX,scaleY,scaleZ);
    item.castShadow=true;item.receiveShadow=true;parent.add(item);return item;
  }
  const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=128;
  const context=labelCanvas.getContext('2d');
  context.fillStyle='#586457';context.fillRect(0,0,512,128);
  context.strokeStyle='#d9c9a4';context.lineWidth=3;context.strokeRect(8,8,496,112);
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
    // Rope bands curve around the bag, with compact knots at each side.
    for(const y of [0.58,1.1]) {
      const ring=mesh(ringGeometry,rope,pivot,0,y,0);ring.rotation.x=Math.PI/2;
    }
    for(const sx of [-1,1])mesh(boxGeometry,rope,pivot,sx*0.46,0.85,0,0.07,0.15,0.15);
    mesh(paperGeometry,targetPaper,pivot,0,0.87,0.301);
    mesh(inkGeometry,targetInk,pivot,0,0.87,0.307);
    mesh(centerGeometry,targetInk,pivot,0,0.87,0.311);
    // Short straw tufts supply a handcrafted silhouette without many triangles.
    for(let i=0;i<5;i++) {
      const tuft=mesh(boxGeometry,endGrain,pivot,(i-2)*0.05,1.56,0.02,0.025,0.14,0.025);
      tuft.rotation.z=(i-2)*0.17;
    }
    mesh(boxGeometry,dark,prop,0,0.32,0.22,0.98,0.3,0.06);
    mesh(labelGeometry,labelMaterial,prop,0,0.32,0.255);
    const solid={minX:target.x-0.575,maxX:target.x+0.575,minY:target.y,maxY:target.y+target.height,minZ:target.z-0.41,maxZ:target.z+0.41};
    ownColliders.push(solid);targetColliders.set(target.id,solid);
    states.set(target.id,{pivot,straw,age:1,flash:0,force:0,dirX:0,dirZ:1});
  }
  const hitTargets=targets.map(target=>({...target,collider:targetColliders.get(target.id)}));
  // A fixed particle pool and one instanced draw call avoid allocation on frames.
  const particleCount=24, particles=Array.from({length:particleCount},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0,size:0}));
  const particleMaterial=new THREE.MeshStandardMaterial({color:0xf2cf83,emissive:0x6f4e22,emissiveIntensity:0.3,roughness:1});
  const particleMesh=new THREE.InstancedMesh(boxGeometry,particleMaterial,particleCount);
  particleMesh.frustumCulled=false;particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(particleMesh);
  const transform=new THREE.Object3D();
  transform.scale.setScalar(0);transform.updateMatrix();
  for(let i=0;i<particleCount;i++)particleMesh.setMatrixAt(i,transform.matrix);
  particleMesh.instanceMatrix.needsUpdate=true;
  let nextParticle=0,hitCount=0;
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
    state.dirX=(target.x-attack.x)/distance;state.dirZ=(target.z-attack.z)/distance;
    state.age=0;state.flash=1;state.force=attack.kind==='kick'?0.28:0.19;
    state.straw.emissiveIntensity=0.8;
    const hitY=Math.min(target.y+target.height,Math.max(target.y,attack.y+(attack.strikeHeight??0.85)));
    const hitX=target.x-state.dirX*0.31, hitZ=target.z-state.dirZ*0.31;
    for(let i=0;i<8;i++) {
      const particle=particles[nextParticle];nextParticle=(nextParticle+1)%particleCount;
      const angle=i*Math.PI/4+hitCount*0.61;
      particle.x=hitX;particle.y=hitY;particle.z=hitZ;
      particle.vx=Math.cos(angle)*0.8-state.dirX*0.75;
      particle.vy=0.7+(i%3)*0.35;
      particle.vz=Math.sin(angle)*0.8-state.dirZ*0.75;
      particle.life=0.34+(i%3)*0.05;particle.size=0.035+(i%2)*0.02;
    }
    hitCount++;
    return {id:target.id,name:target.name,damage:Number.isFinite(attack.damage)?Math.max(0,attack.damage):1,x:hitX,y:hitY,z:hitZ};
  }
  function update(time,dt=1/60) {
    const delta=Number.isFinite(dt)?Math.max(0,Math.min(dt,0.05)):0;
    for(const state of states.values()) {
      state.age+=delta;state.flash=Math.max(0,state.flash-delta*6);
      const wobble=Math.sin(state.age*22)*state.force*Math.exp(-state.age*8);
      state.pivot.rotation.x=state.dirZ*wobble;
      state.pivot.rotation.z=-state.dirX*wobble;
      state.straw.emissiveIntensity=state.flash*0.8;
    }
    for(let i=0;i<particleCount;i++) {
      const particle=particles[i];
      if(particle.life>0) {
        particle.life=Math.max(0,particle.life-delta);
        particle.x+=particle.vx*delta;particle.y+=particle.vy*delta;particle.z+=particle.vz*delta;
        particle.vy-=3*delta;
        transform.position.set(particle.x,particle.y,particle.z);
        transform.rotation.set(particle.life*4,i,particle.life*6);
        transform.scale.setScalar(particle.size*Math.min(1,particle.life*8));
      } else transform.scale.setScalar(0);
      transform.updateMatrix();particleMesh.setMatrixAt(i,transform.matrix);
    }
    particleMesh.instanceMatrix.needsUpdate=true;
  }
  return {colliders:ownColliders,targets,strike,update};
}
