import * as THREE from './three.module.js';

// An authored, walkable little city. All measurements are metres; the avenues
// stay level so the first-person controller needs no special stair handling.
export function createWorld(scene) {
  const colliders = [];
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const batches = new Map();
  const palette = {
    ground: 0xc7b99c, asphalt: 0x555b5b, roadEdge: 0x69706b,
    paving: 0xd9d0b9, curb: 0xe5dec9, white: 0xf8edcf,
    cream: 0xdac5a2, sand: 0xc5a680, terracotta: 0xb9785b,
    rose: 0xc79b86, sage: 0x9da48b, blue: 0x668c96,
    dark: 0x3f4b4c, roof: 0x7f8176, glass: 0x41616b,
    glassLight: 0x718e91, gold: 0xddac60, wood: 0x815b3e,
    grass: 0x8d9b69, grassLight: 0xa3ad7d, leaf: 0x657d4e,
    leafLight: 0x89985e, trunk: 0x7b6048, water: 0x63b3b6,
    tile: 0x263653, cedar: 0x813f32, blossom: 0xed92a1, petal: 0xffc9cc,
    lantern: 0xff7048, silk: 0x168a93,
  };
  const mats = Object.fromEntries(Object.entries(palette).map(([name, color]) => [name,
    new THREE.MeshStandardMaterial({ color, roughness: name === 'water' ? 0.25 : 0.88,
      metalness: name === 'glass' || name === 'glassLight' ? 0.18 : 0 })]));
  const world = new THREE.Group();
  world.name = 'Gale District';
  scene.add(world);
  const transform = new THREE.Object3D();
  function collider(x, y, z, w, h, d) {
    colliders.push({ minX:x-w/2, maxX:x+w/2, minY:y-h/2, maxY:y+h/2, minZ:z-d/2, maxZ:z+d/2 });
  }
  function box(x, y, z, w, h, d, material = 'cream', solid = false, rotation = 0) {
    const mat = typeof material === 'string' ? mats[material] : material;
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push({x,y,z,w,h,d,rotation});
    if (solid) {
      const c = Math.abs(Math.cos(rotation)), s = Math.abs(Math.sin(rotation));
      collider(x,y,z,w*c+d*s,h,w*s+d*c);
    }
  }
  const cylinderGeometries = new Map();
  function cylinder(x,y,z,top,bottom,h,material,segments=10,solid=false) {
    const key = `${top},${bottom},${h},${segments}`;
    if (!cylinderGeometries.has(key)) cylinderGeometries.set(key,new THREE.CylinderGeometry(top,bottom,h,segments));
    const mesh = new THREE.Mesh(cylinderGeometries.get(key),mats[material]);
    mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true;
    world.add(mesh);
    if (solid) collider(x,y,z,Math.max(top,bottom)*2,h,Math.max(top,bottom)*2);
    return mesh;
  }
  function sign(text,x,y,z,w=6,h=1,background='#3f5856',ink='#f7e8c7',rotation=0) {
    const canvas = document.createElement('canvas'); canvas.width=1024; canvas.height=192;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=background;ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeRect(12,12,1000,168);
    ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=`600 ${text.length > 20 ? 48 : 64}px Georgia, serif`;
    ctx.fillText(text,512,99,940);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture,roughness:1}));
    mesh.position.set(x,y,z);mesh.rotation.y=rotation;world.add(mesh);
    return mesh;
  }

  // Large warm ground, neatly edged streets and a generous central promenade.
  box(0,-0.18,0,180,0.36,180,'ground');
  function road(x,z,w,d,axis='z') {
    box(x,0.016,z,w,0.025,d,'asphalt');
    const long=axis==='z'?d:w;
    for(let i=-long/2+2;i<long/2;i+=7) {
      if(axis==='z') box(x,0.033,z+i,0.15,0.012,3,'white');
      else box(x+i,0.033,z,3,0.012,0.15,'white');
    }
  }
  road(0,50,14,60);
  road(0,-44,14,32);
  road(0,14,150,12,'x');
  road(0,-35,150,10,'x');
  road(-69,-1,11,152);road(69,-1,11,152);
  road(0,-73,149,10,'x');road(0,73,149,10,'x');
  // Sidewalks define the street wall; low edges can be walked across.
  box(-9.4,0.08,46,4.6,0.16,55,'paving');box(9.4,0.08,46,4.6,0.16,55,'paving');
  for(const z of [6.9,21.1,-42,-28]) box(0,0.085,z,125,0.17,2,'paving');
  for(const x of [-61.8,61.8])box(x,0.085,0,3.2,0.17,140,'paving');
  box(0,0.07,-10,33,0.14,35,'paving',true);
  collider(0,.085,6.9,125,.17,2);
  box(0,0.09,-59,28,0.18,19,'paving');
  for(const x of [-16.6,16.6])box(x,0.13,-10,0.32,0.26,35.2,'curb');
  for(const x of [-11.5,11.5])box(x,0.11,47,0.28,0.22,55,'curb');
  // Inlaid plaza grid and decorative border.
  for(let x=-15;x<=15;x+=3)box(x,0.148,-10,0.035,0.009,33,'sand');
  for(let z=-25;z<=6;z+=3)box(0,0.148,z,32,0.009,0.035,'sand');
  for(const x of [-14,14])box(x,0.155,-10,0.28,0.012,31,'terracotta');
  for(const z of [-25,5])box(0,0.155,z,28,0.012,0.28,'terracotta');
  // Zebra crossings are legible landmarks at every approach.
  for(const x of [-12,12])for(let z=9.3;z<19;z+=1.45)box(x,0.043,z,3.2,0.018,0.65,'white');
  for(const z of [24,-27])for(let x=-6;x<7;x+=1.5)box(x,0.043,z,0.7,0.018,3.2,'white');
  for(const x of [-60,60])for(let z=-38.8;z<-31;z+=1.4)box(x,0.043,z,3.2,0.018,0.65,'white');

  // Glazed hip roofs with wide, layered eaves on the buildings facing the square.
  function roof(x,y,z,w,d,h) {
    box(x,y-.22,z,w-.6,.42,d-.6,'cedar');
    box(x,y,z,w,.2,d,'tile');
    const slope=new THREE.Mesh(new THREE.CylinderGeometry(.4,Math.SQRT1_2,1,4,1,false,Math.PI/4),mats.tile);
    slope.position.set(x,y+h/2,z);
    slope.scale.set(w,h,d);
    slope.castShadow=slope.receiveShadow=true;
    world.add(slope);
    box(x,y+h,z,w*.59,.18,d*.59,'tile');
    for(const side of [-1,1]) {
      box(x,y-.14,z+side*(d/2-.14),w,.08,.19,'gold');
      box(x+side*(w/2-.14),y-.14,z,.19,.08,d,'gold');
    }
  }
  // Buildings share materials and their hundreds of windows are instanced.
  function building({x,z,w,d,h,color='cream',floors=3,name,awning=false}) {
    box(x,h/2,z,w,h,d,color,true);
    box(x,0.35,z,w+0.35,0.7,d+0.35,'sand');
    box(x,h-0.25,z,w+0.65,0.5,d+0.65,'curb');
    box(x,h+0.12,z,w-0.7,0.24,d-0.7,'roof');
    // Raised parapets cast a crisp silhouette.
    if (Math.abs(x)<40) roof(x,h+.65,z,w+2.7,d+2.7,2.6);
    for(const sx of [-1,1])box(x+sx*(w/2-0.17),h+0.5,z,0.34,0.8,d,'cream');
    for(const sz of [-1,1])box(x,h+0.5,z+sz*(d/2-0.17),w,0.8,0.34,'cream');
    const floorHeight=(h-1.5)/floors;
    for(let f=0;f<floors;f++) {
      const y=2.05+f*floorHeight;
      const winH=Math.min(1.9,floorHeight*0.57);
      const count=Math.max(2,Math.floor((w-2)/3));
      for(let i=0;i<count;i++) {
        const wx=x+(i-(count-1)/2)*((w-3)/count);
        for(const side of [-1,1]) {
          const zz=z+side*(d/2+0.025);
          box(wx,y,zz,1.55,winH+0.18,0.12,'sand');
          box(wx,y,zz+side*0.075,1.31,winH-0.09,0.08,(i+f)%5===0?'glassLight':'glass');
          box(wx,y,zz+side*0.13,0.07,winH,0.04,'cream');
          box(wx,y-winH/2-0.07,zz+side*0.1,1.8,0.12,0.3,'curb');
        }
      }
      const sideCount=Math.max(2,Math.floor((d-2)/3.5));
      for(let i=0;i<sideCount;i++)for(const side of [-1,1]) {
        const zz=z+(i-(sideCount-1)/2)*((d-3)/sideCount);
        box(x+side*(w/2+0.025),y,zz,0.12,winH+0.2,1.55,'sand');
        box(x+side*(w/2+0.1),y,zz,0.08,winH-0.1,1.3,(i+f)%4===0?'glassLight':'glass');
      }
      if(f>0)box(x,y-floorHeight/2,z,w+0.15,0.16,d+0.15,'sand');
    }
    // Recess-like entrance and bright stone doorway.
    const front=z+d/2;
    box(x,1.35,front+0.09,1.8,2.7,0.2,'sand');
    box(x,1.25,front+0.21,1.32,2.5,0.05,'dark');
    box(x+0.43,1.25,front+0.26,0.07,0.32,0.08,'gold');
    if(name)sign(name,x,3.65,front+0.2,Math.min(w-2,10),1.05);
    if(awning) {
      box(x,3.1,front+1.1,w-1,0.22,2.2,'sage');
      box(x,2.87,front+2.16,w-1,0.4,0.12,'sage');
      for(let xx=x-w/2+1;xx<x+w/2-0.5;xx+=1.3)box(xx,3.23,front+1.1,0.5,0.04,2.2,'curb');
      for(const sx of [-1,1])box(x+sx*(w/2-0.8),1.55,front+2.0,0.12,3.1,0.12,'dark',true);
    }
    // Rooftop skylight, AC plant and chimney.
    box(x-w*0.2,h+0.65,z-d*0.18,2.2,0.85,2,'sage');
    box(x-w*0.2,h+1.08,z-d*0.18,2.35,0.12,2.15,'dark');
    for(let i=0;i<3;i++)box(x-w*0.2-0.65+i*0.6,h+0.7,z-d*0.18+1.02,0.12,0.4,0.035,'dark');
    box(x+w*0.27,h+1,z-d*0.3,0.85,2,0.9,'terracotta');
    box(x+w*0.27,h+2.05,z-d*0.3,1.1,0.18,1.15,'curb');
  }
  building({x:-29,z:-12,w:20,d:23,h:12.5,color:'terracotta',floors:3,name:'PLUM  TEA  HOUSE',awning:true});
  building({x:30,z:-10,w:21,d:27,h:20,color:'cream',floors:5,name:'CLOUD  REST  INN'});
  building({x:-31,z:-56,w:23,d:24,h:18,color:'sage',floors:4,name:'CITY  ARCHIVES'});
  building({x:30,z:-56,w:24,d:24,h:14.5,color:'rose',floors:3,name:'ATELIER  09',awning:true});
  building({x:-29,z:44,w:23,d:30,h:15.5,color:'cream',floors:4,name:'MERCER  HOUSE'});
  building({x:31,z:43,w:24,d:28,h:10.5,color:'sage',floors:2,name:'MARKET  HALL',awning:true});
  building({x:-55,z:-55,w:17,d:26,h:24,color:'sand',floors:6});
  building({x:56,z:-56,w:14,d:25,h:27,color:'blue',floors:7});
  building({x:-55,z:45,w:16,d:27,h:11.5,color:'rose',floors:3,name:'BOOKS & PAPER'});
  building({x:56,z:45,w:14,d:29,h:18,color:'terracotta',floors:4});
  // A little corner workshop gives the east side a less monumental scale.
  building({x:54,z:-7,w:15,d:20,h:7.5,color:'sand',floors:2,name:'CYCLE  WORKS',awning:true});

  // Civic clock tower anchors the view through the square from the spawn.
  box(0,1,-58,13,2,13,'sand',true);
  box(0,7,-58,10,12,10,'cream',true);
  box(0,14,-58,7.6,4,7.6,'terracotta',true);
  box(0,16.2,-58,9,0.7,9,'curb');
  box(0,19,-58,6.2,5.2,6.2,'cream',true);
  for(const side of [-1,1])for(const x of [-2.2,2.2])box(x,19,-58+side*3.16,0.6,4.8,0.5,'sand');
  box(0,21.8,-58,7.5,0.8,7.5,'curb');
  roof(0,9,-58,15,15,2.25);
  roof(0,16.55,-58,12.2,12.2,2);
  roof(0,22,-58,10,10,2.35);
  cylinder(0,25.8,-58,.035,.17,3,'gold',6);
  for(let i=0;i<3;i++) cylinder(0,24.9+i*.45,-58,.45-i*.09,.45-i*.09,.18,'gold',8);
  function clockFace(x,y,z,rotation) {
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#ede3c9';ctx.beginPath();ctx.arc(128,128,119,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#48524c';ctx.lineWidth=8;ctx.stroke();ctx.lineWidth=5;
    for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(128+Math.sin(a)*97,128-Math.cos(a)*97);ctx.lineTo(128+Math.sin(a)*108,128-Math.cos(a)*108);ctx.stroke();}
    ctx.lineCap='round';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(90,92);ctx.moveTo(128,128);ctx.lineTo(172,61);ctx.stroke();
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(new THREE.CircleGeometry(1.75,32),new THREE.MeshStandardMaterial({map:tex,roughness:1}));
    mesh.position.set(x,y,z);mesh.rotation.y=rotation;world.add(mesh);
  }
  clockFace(0,14,-52.94,0);clockFace(5.06,14,-58,Math.PI/2);clockFace(-5.06,14,-58,-Math.PI/2);
  sign('GALE  SQUARE',0,4.2,-52.94,8,1);
  box(0,1.5,-52.91,2.8,3,0.14,'dark');
  box(0,4.95,-52.8,3.8,0.35,0.8,'sand');

  // Fountain: a broad stone basin, turquoise surface, and tiered central column.
  cylinder(0,0.27,-11,4.5,4.7,0.54,'sand',16,true);
  cylinder(0,0.61,-11,4.45,4.45,0.27,'curb',16);
  cylinder(0,0.76,-11,4.05,4.05,0.08,'water',32);
  cylinder(0,1.17,-11,0.7,1,1.1,'sand',10);
  cylinder(0,1.79,-11,2.2,1.55,0.36,'curb',12);
  cylinder(0,2.15,-11,0.3,0.45,0.5,'sand',10);
  cylinder(0,2.51,-11,1.15,0.65,0.28,'curb',12);
  cylinder(0,2.76,-11,0.12,0.2,0.35,'gold',8);
  const waterStreams=[];
  const waterMat=new THREE.MeshStandardMaterial({color:0xb3e0dd,transparent:true,opacity:0.7,roughness:0.25});
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.cos(a)*0.5,2.55,Math.sin(a)*0.5-11),new THREE.Vector3(Math.cos(a)*1.8,2.5,Math.sin(a)*1.8-11),new THREE.Vector3(Math.cos(a)*2.7,0.82,Math.sin(a)*2.7-11));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,10,0.035,4,false),waterMat);world.add(mesh);waterStreams.push(mesh);
  }
  // Park, low planters and an unmistakable walking loop west of the square.
  box(-51,0.045,-12,21,0.08,27,'grass');
  box(-51,0.09,-11,3,0.1,29,'paving');box(-51,0.09,-13,22,0.1,2.7,'paving');
  box(-51,0.055,-26.6,22,0.1,1.2,'paving');
  function tree(x,z,size=1) {
    cylinder(x,1.5*size,z,0.18*size,0.25*size,3*size,'trunk',7,true);
    const leaves=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),mats.leaf);
    leaves.position.set(x,3.7*size,z);leaves.scale.set(2.15*size,2.5*size,2.05*size);leaves.rotation.y=x*0.2;leaves.castShadow=true;world.add(leaves);
    const crown=new THREE.Mesh(leaves.geometry,mats.leafLight);crown.position.set(x-0.5*size,4.75*size,z+0.1*size);crown.scale.set(1.6*size,1.55*size,1.45*size);crown.castShadow=true;world.add(crown);
  }
  for(const [x,z,s] of [[-57,-22,1.05],[-44,-22,0.95],[-57,-5,1.1],[-44,-4,0.9],[-54,0,0.8],[-46,-17,0.8]])tree(x,z,s);
  function planter(x,z,w=3.5,d=2.4) {
    box(x,0.4,z,w,0.8,d,'sand',true);box(x,0.82,z,w+0.12,0.16,d+0.12,'curb');
    box(x,0.92,z,w-0.4,0.12,d-0.4,'ground');
    for(let i=0;i<3;i++)box(x-w*0.28+i*w*0.28,1.13,z,w*0.3,0.5,d*0.7,'leaf');
  }
  planter(-12,-21,3,3);planter(12,-21,3,3);planter(-12,1,3,3);planter(12,1,3,3);
  const flowerShape = new THREE.IcosahedronGeometry(1,0);
  function cherry(x,z,scale) {
    cylinder(x,1.8*scale,z,.16*scale,.26*scale,3.6*scale,'trunk',7,true);
    for(const side of [-1,1]){
      const limb=cylinder(x+side*.74*scale,3.07*scale,z,.11*scale,.17*scale,2.14*scale,'trunk',6);
      limb.rotation.z=-side*.83;
    }
    for(const [dx,dy,dz,r] of [[-1.7,4,.23,1.7],[1.53,3.81,-.31,1.83],[0,4.94,-.3,2.34],[.28,4.28,.91,1.53]]) {
      for(const top of [false,true]){
        const cluster=new THREE.Mesh(flowerShape,top ? mats.petal : mats.blossom);
        cluster.position.set(x+dx*scale,(dy+(top ? .58 : 0))*scale,z+dz*scale);
        const size=r*scale*(top ? .92 : 1);
        cluster.scale.set(size,size*(top ? .55 : .73),size*.9);
        cluster.rotation.y=dx+(top ? .35 : 0);
        cluster.castShadow=true;
        world.add(cluster);
      }
    }
  }
  for(const x of [-12,12])for(const z of [-21,1])cherry(x,z,1);

  // Paired cloth standards and hanging paper lanterns frame the practice lanes.
  for(const side of [-1,1]) for(const z of [-18,-2.3]) {
    const x=side*7.7;
    cylinder(x,2.46,z,.058,.085,4.92,'cedar',8,true);
    cylinder(x,.32,z,.22,.32,.64,'tile',8,true);
    box(x,4.65,z,2.16,.105,.1,'cedar');
    const flag=x-side*.5;
    box(flag,3.48,z,.79,2.33,.05,'tile');
    for(const y of [2.47,4.46])box(flag,y,z,.8,.065,.06,'gold');
    box(flag,2.67,z,.8,.135,.06,'silk');
    for(const face of [-1,1]){
      const mark=new THREE.Mesh(new THREE.OctahedronGeometry(.31),mats.silk);
      mark.position.set(flag,3.55,z+face*.03);mark.scale.set(1,1.82,.15);world.add(mark);
      const center=new THREE.Mesh(new THREE.OctahedronGeometry(.146),mats.gold);
      center.position.set(flag,3.55,z+face*.077);center.scale.set(1,1.58,.16);world.add(center);
    }
    const hook=x+side*.62;
    cylinder(hook,4.37,z,.025,.025,.55,'tile',6);
    cylinder(hook,3.81,z,.31,.31,.63,'lantern',10);
    for(const y of [3.49,4.13])cylinder(hook,y,z,.23,.23,.1,'tile',10);
    cylinder(hook,3.31,z,.035,.06,.28,'gold',6);
  }
  planter(46,2,4,2);planter(50,23,4,2);planter(-47,23,4,2);
  function bench(x,z,rotation=0) {
    const c=Math.cos(rotation),s=Math.sin(rotation);
    function part(dx,y,dz,w,h,d,mat,solid=false){box(x+dx*c+dz*s,y,z-dx*s+dz*c,w,h,d,mat,solid,rotation);}
    part(0,0.61,0,2.8,0.16,0.75,'wood',true);
    part(0,1.08,-0.37,2.8,0.66,0.14,'wood',true);
    for(const dx of [-1.03,1.03]){part(dx,0.3,0,0.12,0.6,0.65,'dark');part(dx,0.94,0,0.12,0.12,0.8,'dark');}
  }
  bench(-10,-10,Math.PI/2);bench(10,-10,-Math.PI/2);bench(-9,-23,Math.PI);bench(9,-23,Math.PI);
  bench(-55,-12,Math.PI/2);bench(-47,-12,-Math.PI/2);bench(-51,-24,Math.PI);
  bench(47,23);bench(-46,23);
  // Slender avenue lamps and familiar street furniture.
  function lamp(x,z,rotation=0) {
    cylinder(x,0.15,z,0.3,0.38,0.3,'dark',8,true);
    cylinder(x,2.7,z,0.07,0.11,5.2,'dark',8);
    box(x+Math.sin(rotation)*0.55,5.2,z+Math.cos(rotation)*0.55,0.15,0.15,1.25,'dark',false,rotation);
    box(x+Math.sin(rotation)*1.05,5.08,z+Math.cos(rotation)*1.05,0.65,0.16,0.85,'cream',false,rotation);
    box(x+Math.sin(rotation)*1.05,4.98,z+Math.cos(rotation)*1.05,0.45,0.07,0.65,'white',false,rotation);
  }
  for(const z of [29,58]){lamp(-9.8,z,Math.PI/2);lamp(9.8,z,-Math.PI/2);}
  for(const x of [-43,-18,18,44])lamp(x,6,0);
  lamp(-13,-25,Math.PI/2);lamp(13,-25,-Math.PI/2);lamp(-10,-46,Math.PI/2);lamp(10,-46,-Math.PI/2);
  for(const [x,z] of [[-15,3],[15,3],[-48,-25],[43,23]]) {
    cylinder(x,0.5,z,0.34,0.29,1,'dark',10,true);
    cylinder(x,1.02,z,0.39,0.39,0.12,'sage',10);
  }
  // Bollards protect the plaza while leaving broad gaps for the player.
  for(const x of [-14,-10,10,14]){cylinder(x,0.5,5.5,0.13,0.17,1,'dark',8,true);cylinder(x,0.88,5.5,0.145,0.145,0.08,'gold',8);}
  // Wayfinding sign at the arrival point.
  cylinder(-11.6,1.65,23,0.07,0.07,3.3,'dark',8,true);
  sign('OLD TOWN  ↑',-11.6,2.9,23.1,3.9,0.72);
  sign('GARDEN WALK  ←',-11.6,2.1,23.1,3.9,0.72,'#8d6850');

  // Parked low-poly cars; windscreens, inset tyres and bumpers read at eye level.
  const carMats = [0xc18857,0xd4d4b7,0x719497,0x9e5a4c,0x849072].map(color=>new THREE.MeshStandardMaterial({color,roughness:0.65}));
  function car(x,z,rotation,color=0,van=false) {
    const c=Math.cos(rotation),s=Math.sin(rotation),body=carMats[color%carMats.length];
    function part(dx,y,dz,w,h,d,mat){box(x+dx*c+dz*s,y,z-dx*s+dz*c,w,h,d,mat,false,rotation);}
    const length=van?5.1:4.4;
    part(0,0.67,0,1.95,0.72,length,body);
    part(0,1.25,van?-0.35:-0.25,1.75,0.65,van?3.6:2.4,body);
    part(0,1.44,van?1.47:0.99,1.5,0.58,0.05,'glass');
    part(0,1.44,van?-2.17:-1.49,1.5,0.5,0.05,'glass');
    for(const side of [-1,1]) {
      part(side*0.89,1.39,van?-0.35:-0.25,0.04,0.5,van?2.8:1.9,'glass');
      for(const zz of [-1.45,1.4])part(side*0.98,0.39,zz,0.2,0.64,0.67,'dark');
      part(side*0.61,0.79,length/2+0.03,0.44,0.22,0.06,'white');
      part(side*0.64,0.79,-length/2-0.03,0.34,0.18,0.06,'terracotta');
    }
    part(0,0.47,length/2+0.08,1.9,0.17,0.14,'dark');
    part(0,0.47,-length/2-0.08,1.9,0.17,0.14,'dark');
    collider(x,0.85,z,Math.abs(c)*2.1+Math.abs(s)*length,1.7,Math.abs(s)*2.1+Math.abs(c)*length);
  }
  car(-4.7,40,0,2);car(4.7,59,Math.PI,0);car(-38,11.1,Math.PI/2,1);car(44,17,Math.PI/2,3);
  car(-72,-9,0,4);car(71,34,Math.PI,1,true);car(31,-32.3,Math.PI/2,2);car(-44,-37.8,-Math.PI/2,0,true);
  // Parking bays, small delivery crates and sheltered cafe tables.
  for(const z of [36,43,53,60]){box(-4.6,0.04,z,4.0,0.015,0.1,'white');box(4.6,0.04,z,4,0.015,0.1,'white');}
  for(const [x,z] of [[-22,3],[-33,3]]) {
    cylinder(x,0.83,z,0.85,0.85,0.14,'wood',10,true);
    cylinder(x,0.43,z,0.08,0.12,0.8,'dark',6);
    for(const dx of [-1.25,1.25]){box(x+dx,0.45,z,0.62,0.12,0.65,'sage',true);box(x+dx,0.74,z-0.3,0.62,0.65,0.12,'sage');}
    cylinder(x,2,z,0.04,0.04,2.5,'dark',6);
    cylinder(x,3.1,z,0.12,1.9,0.72,'cream',8);
  }
  for(const [x,z] of [[44,-15],[46,-15],[44,-17]]){box(x,0.6,z,1.3,1.2,1.3,'wood',true);box(x,0.62,z,1.35,0.13,1.35,'sand');}

  // City edge: real walls stop the player; distant scenery creates a generous horizon.
  for(const x of [-83,83])box(x,1.5,0,1.5,3,167,'sand',true);
  for(const z of [-83,83])box(0,1.5,z,167,3,1.5,'sand',true);
  for(const x of [-83,83])box(x,3.08,0,1.9,0.2,167,'curb');
  for(const z of [-83,83])box(0,3.08,z,167,0.2,1.9,'curb');
  for(const x of [-85.5,85.5])collider(x,15,0,3,30,180);
  for(const z of [-85.5,85.5])collider(0,15,z,180,30,3);
  // Distant skyline uses larger, deliberately spaced volumes rather than noise.
  for(const [x,z,w,d,h,color] of [[-98,-54,18,17,25,'sand'],[-96,8,14,22,19,'rose'],[97,-38,17,17,31,'sand'],[98,24,22,18,20,'cream'],[-47,-98,21,20,28,'cream'],[43,-100,18,17,33,'sage'],[15,100,27,15,20,'sand']]) {
    box(x,h/2,z,w,h,d,color);box(x,h,z,w+0.6,0.7,d+0.6,'curb');
    for(let y=3;y<h-2;y+=3)for(let xx=-w/2+2;xx<w/2-1;xx+=3)box(x+xx,y,z+d/2+0.02,1.3,1.5,0.08,'glass');
  }
  const mountainMats=[0xa6a596,0xb6b09a,0x999e94,0xc2baa4].map(color=>new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true}));
  const mountainGeometry=new THREE.ConeGeometry(1,1,5,1);
  for(let i=0;i<22;i++) {
    const a=(i/22)*Math.PI*2;
    const radius=175+(i%3)*12,height=35+(i*13%37),width=33+(i*11%29);
    const mountain=new THREE.Mesh(mountainGeometry,mountainMats[i%4]);
    mountain.position.set(Math.cos(a)*radius,height/2-7,Math.sin(a)*radius);
    mountain.scale.set(width,height,width*0.9);mountain.rotation.y=i*1.7;world.add(mountain);
  }
  // Commit all box batches in one draw call per material, including the facades.
  for(const [material,items] of batches) {
    const mesh=new THREE.InstancedMesh(unitBox,material,items.length);
    for(let i=0;i<items.length;i++) {
      const p=items[i];transform.position.set(p.x,p.y,p.z);transform.rotation.set(0,p.rotation,0);transform.scale.set(p.w,p.h,p.d);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
    }
    // Coplanar road and paving slabs receive building shadows without shadowing each other.
    mesh.castShadow=material!==mats.asphalt && material!==mats.ground && material!==mats.paving;
    mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();world.add(mesh);
  }
  return {colliders,spawn:{x:0,y:0,z:10.5},update(time) {
    waterMat.opacity=0.64+Math.sin(time*2.1)*0.07;
  }};
}
