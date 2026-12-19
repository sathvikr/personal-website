import * as THREE from './three.module.js';

// An authored, walkable little city. All measurements are metres; the avenues
// stay level so the first-person controller needs no special stair handling.
export function createWorld(scene) {
  const colliders = [];
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const batches = new Map();
  const palette = {
    ground: 0x905c33,
    paving: 0xd9d0b9, curb: 0xe5dec9, white: 0xf8edcf,
    cream: 0xffe6b4, sand: 0xc79d6e, terracotta: 0xe08a55,
    rose: 0xc79b86, sage: 0x9da48b, blue: 0x668c96,
    dark: 0x3f3743,
    gold: 0xf2b455, wood: 0x6d3e30,
    grass: 0x88b242,
    leafLight: 0x92c53a, trunk: 0x583330,
    tile: 0x263653, cedar: 0xac4131,
    silk: 0x187182,
  };
  const mats = Object.fromEntries(Object.entries(palette).map(([name, color]) => [name,
    new THREE.MeshStandardMaterial({ color, roughness: .88 })]));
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
  // Collect static instances once. Cylinder transforms remain adjustable
  // during assembly for branches and sloping beams.
  const cylinders = new Map();
  function cylinder(x,y,z,top,bottom,h,material,segments=10,solid=false) {
    const key = `${material},${(top/bottom).toFixed(3)},${segments}`;
    if (!cylinders.has(key)) cylinders.set(key,{
      geometry:new THREE.CylinderGeometry(top/bottom,1,1,segments), mat:mats[material], parts:[],
    });
    const part = new THREE.Object3D();
    part.position.set(x,y,z);
    part.scale.set(bottom,h,bottom);
    cylinders.get(key).parts.push(part);
    if (solid) collider(x,y,z,Math.max(top,bottom)*2,h,Math.max(top,bottom)*2);
    return part;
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

  // Paint in world units. A single repeatable atlas for each surface keeps
  // brush sizes consistent at a street corner and across the whole plaza.
  let seed = 7127;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  function painted(size, draw) {
    const image = document.createElement('canvas');
    image.width = image.height = size;
    draw(image.getContext('2d'), size);
    const map = new THREE.CanvasTexture(image);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }
  function washes(ctx, size) {
    // Broad pools of colour, dry brush flecks, and broken strokes near the edges.
    for (let i=0; i<1900; ++i) {
      const r = i < 130 ? 20 + random()*55 : 1 + random()*12;
      const x = random()*size, y = random()*size;
      ctx.fillStyle = i%2 ? '#fff0b84f' : '#92533522';
      ctx.globalAlpha = i<130 ? .22 : .65;
      ctx.beginPath();
      ctx.ellipse(x,y,r,r*(.14+random()*.27),-.3+random()*.6,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for(let i=0;i<14000;i++) {
      ctx.fillStyle = i%2 ? '#7e482423' : '#fffddf47';
      ctx.fillRect(random()*size,random()*size,random()*2+1,random()*1.6);
    }
  }
  const lane = new THREE.MeshStandardMaterial({ roughness:1, map:painted(768,(ctx,size) => {
    ctx.fillStyle='#dbaf76';ctx.fillRect(0,0,size,size);
    washes(ctx,size);
    for(let i=0;i<125;i++) {
      const x=random()*size,y=random()*size;
      const width=.7+random()**3*10;
      ctx.fillStyle='#a66f499c';
      ctx.beginPath();ctx.ellipse(x,y,width,width*.41,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#f6dca1';
      ctx.beginPath();ctx.ellipse(x-1,y-1,width*.9,width*.33,0,0,Math.PI*2);ctx.fill();
    }
  })});
  const stone = new THREE.MeshStandardMaterial({ roughness:1, map:painted(768,(ctx,size) => {
    ctx.fillStyle='#ac8865';ctx.fillRect(0,0,size,size);
    const tints=['#e2c596','#d6b789','#dfc498','#d7ba8b','#dec69b'];
    const w = size/5, h = size/8;
    for(let row=0;row<8;row++) for(let col=0;col<5;col++) {
      const x=(col-row%2*.5)*w, y=row*h;
      const cut=random()*9+2;
      const colour=tints[Math.floor(random()*tints.length)];
      for(const dx of (x<0 ? [x,x+size] : [x])) {
        ctx.fillStyle=colour;
        ctx.beginPath();
        ctx.moveTo(dx+cut,y+1);
        ctx.lineTo(dx+w-3,y+1);ctx.lineTo(dx+w-1,y+5);
        ctx.lineTo(dx+w-1,y+h-cut);ctx.lineTo(dx+w-cut,y+h-1);
        ctx.lineTo(dx+4,y+h-1);ctx.lineTo(dx+1,y+h-4);
        ctx.lineTo(dx+1,y+cut);ctx.closePath();ctx.fill();
        ctx.strokeStyle='#fff4be9e';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(dx+2,y+h-7);ctx.lineTo(dx+2,y+cut);
        ctx.lineTo(dx+cut,y+2);ctx.lineTo(dx+w-6,y+2);ctx.stroke();
      }
    }
    washes(ctx,size);
  })});
  function surface(x,y,z,w,d,mat,thickness=0) {
    if(thickness) {
      box(x,y-thickness/2-.004,z,w,thickness,d,'curb');
      collider(x,y-thickness/2,z,w,thickness,d);
    }
    const geo=new THREE.PlaneGeometry(w,d);
    const uv=geo.getAttribute('uv');
    for(let i=0;i<uv.count;i++) uv.setXY(i,(x+w*(uv.getX(i)-.5))/6,(-z+d*(uv.getY(i)-.5))/6);
    const patch=new THREE.Mesh(geo,mat);
    patch.rotation.x=-Math.PI/2;
    patch.position.set(x,y,z);
    patch.receiveShadow=true;
    world.add(patch);
  }
  surface(0,0,0,180,180,lane);
  for(const x of [-9.4,9.4]) surface(x,.16,46,4.6,55,stone,.16);
  for(const z of [6.9,21.1,-42,-28]) surface(0,.17,z,125,2,stone,.17);
  for(const x of [-61.8,61.8])surface(x,.18,0,3.2,140,stone,.18);
  surface(0,.14,-10,33,35,stone,.14);
  surface(0,.18,-59,28,19,stone,.18);
  for(const x of [-16.6,16.6])box(x,.13,-10,.32,.26,35.2,'curb');
  for(const x of [-11.5,11.5])box(x,.11,47,.28,.22,55,'curb');
  for(const x of [-14,14])box(x,.145,-10,.24,.012,31,'terracotta');
  for(const z of [-25,5])box(0,.145,z,28,.012,.24,'terracotta');
  // Glazed channels and a line of brass cabochons at the square entrance.
  for(const z of [4.84,5.16])box(0,.145,z,28,.01,.055,'tile');
  for(let x=-13.5;x<14;x+=1.5)box(x,.154,5,.12,.01,.12,'gold',false,Math.PI/4);

  const roofTile = new THREE.MeshStandardMaterial({roughness:.8,map:painted(256,(ctx,n)=>{
    ctx.fillStyle='#304866';ctx.fillRect(0,0,n,n);
    for(let y=0;y<n;y+=32) {
      ctx.fillStyle='#1e2b49';ctx.fillRect(0,y,n,4);
      ctx.fillStyle='#496486';ctx.fillRect(0,y+4,n,3);
    }
    for(let x=0;x<n;x+=32) {
      ctx.fillStyle='#1d304b';ctx.fillRect(x,0,4,n);
      ctx.fillStyle='#597594';ctx.fillRect(x+5,0,3,n);
    }
  })});
  // Each hip has a shallow sweep and upturned corners. Keep the tile spacing
  // in metres across the four faces, from market stalls to the pagoda.
  function roof(x,y,z,w,d,h) {
    const vertices=[],uv=[],indices=[];
    for(let side=0;side<4;side++) {
      const a=side*Math.PI/2, c=Math.cos(a), s=Math.sin(a);
      const width=side%2 ? d : w, depth=side%2 ? w : d;
      for(let j=-1;j<=5;j++) for(let i=0;i<=12;i++) {
        const t=Math.max(0,j/5), u=i/6-1;
        const dx=u*(.5-.28*t)*width, dz=(.5-.28*t)*depth;
        const rise=j<0 ? -.01 : h*(.32*t+.68*t*t+.23*(1-t)*u**6);
        vertices.push(c*dx+s*dz,rise,c*dz-s*dx);
        uv.push(dx/2.25,t*depth*.11);
        const k=vertices.length/3-1;
        if(i && j>=0)indices.push(k-14,k-13,k-1,k-13,k,k-1);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    const slope=new THREE.Mesh(geo,roofTile);
    slope.position.set(x,y,z);slope.castShadow=slope.receiveShadow=true;world.add(slope);
    box(x,y+h,z,w*.46,.16,d*.46,'tile');
    box(x,y-.22,z,w-.67,.42,d-.67,'cedar');
    box(x,y,z,w,.16,d,'tile');
    for(const side of [-1,1]) {
      box(x,y-.14,z+side*(d/2-.14),w,.08,.19,'gold');
      box(x+side*(w/2-.14),y-.14,z,.19,.08,d,'gold');
      for(let dx=-w/2+1;dx<w/2;dx+=.85)box(x+dx,y-.34,z+side*(d/2-.32),.19,.19,.33,'wood');
      for(let dz=-d/2+1;dz<d/2;dz+=.85)box(x+side*(w/2-.32),y-.34,z+dz,.33,.19,.19,'wood');
    }
  }
  // Paper lattice screens pick up the warm reflection of the opposite shops.
  function screen(dusk, glow) {
    return new THREE.MeshStandardMaterial({roughness:.87,map:painted(128,(ctx,n)=>{
      const grad=ctx.createLinearGradient(0,0,0,n);
      grad.addColorStop(0,dusk);grad.addColorStop(1,glow);
      ctx.fillStyle=grad;ctx.fillRect(0,0,n,n);
      ctx.fillStyle='#392634';
      for(let x=0;x<=128;x+=32)ctx.fillRect(x-2,0,4,n);
      for(let y=0;y<=128;y+=32)ctx.fillRect(0,y-1,n,3);
      ctx.fillRect(61,0,7,n);
    })});
  }
  mats.glass=screen('#273145','#6d8e94');
  mats.glassLight=screen('#88544c','#ffe4a0');
  // Hanging painted shop pennants. The pole sits on the facade, away from the paths.
  function pennant(x,y,z,side,glyph,bg) {
    box(x,y+2.15,z,2.05,.135,.12,'wood');
    const map=painted(256,(ctx,n)=>{
      ctx.fillStyle=bg;ctx.fillRect(0,0,n,n);
      ctx.strokeStyle='#e4bd75';ctx.lineWidth=4;ctx.strokeRect(8,5,240,246);
      ctx.fillStyle='#fff0c0';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.save();ctx.scale(1,.42);
      ctx.font='bold 174px serif';ctx.fillText(glyph,128,308);ctx.restore();
      for(const v of [38,217]) {
        ctx.beginPath();ctx.moveTo(128,v-12);ctx.lineTo(155,v);
        ctx.lineTo(128,v+12);ctx.lineTo(101,v);ctx.closePath();ctx.fill();
      }
    });
    const banner=new THREE.Mesh(new THREE.PlaneGeometry(1.54,4.2),new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide}));
    banner.position.set(x,y,z);banner.rotation.y=side*.2;banner.castShadow=true;
    world.add(banner);
  }
  // Buildings share materials and their hundreds of windows are instanced.
  function building({x,z,w,d,h,color='cream',floors=3,name,awning=false}) {
    box(x,h/2,z,w,h,d,color,true);
    box(x,0.35,z,w+0.35,0.7,d+0.35,'sand');
    roof(x,h+.35,z,w+2.9,d+2.9,2.35);
    const floorHeight=(h-1.5)/floors;
    // Wrap all elevations around their local frontage. Each building has
    // recessed screens between heavy posts and a weathered plaster lintel.
    for(let edge=0;edge<4;edge++){
      const angle=edge*Math.PI/2, c=Math.cos(angle), s=Math.sin(angle);
      const width=edge%2?d:w,depth=edge%2?w:d;
      const wall=(u,v,t,a,b,k,mat) => box(x+c*u+s*(depth/2+t),v,z-s*u+c*(depth/2+t),a,b,k,mat,false,angle);
      const bays=Math.round(width/3.1);
      for(let bay=0;bay<=bays;bay++){
        const u=(width-.34)*(bay/bays-.5);
        wall(u,h/2,.075,.21,h,.18,'wood');
        wall(u,.62,.16,.31,1.24,.29,'sand');
      }
      for(let f=0;f<floors;f++){
        const y=2.04+f*floorHeight;
        const winH=Math.min(2.1,floorHeight*.58);
        const winW=Math.min(2.4,width/bays-.68);
        for(let i=0;i<bays;i++){
          const center=(width-.34)*((i+.5)/bays-.5);
          if(!edge&&!f&&Math.abs(center)<1.9)continue;
          wall(center,y,.042,winW+.2,winH+.18,.11,'wood');
          wall(center,y,.113,winW,winH,.045,(i+f+edge)%5===0?'glassLight':'glass');
          wall(center,y-winH/2-.11,.156,winW+.39,.136,.39,'cedar');
        }
        wall(0,y+winH/2+.24,.18,width+.28,.19,.44,'wood');
        if(f>0){
          wall(0,y-floorHeight/2,.16,width+.32,.27,.32,'cedar');
          if(f===1||f===floors-1){
            wall(0,y-floorHeight/2+.12,.62,width+1.6,.15,.9,'tile');
            wall(0,y-floorHeight/2-.035,.95,width+1.6,.16,.125,'wood');
          }
        }
      }
    }
    // Recess-like entrance and bright stone doorway.
    const front=z+d/2;
    box(x,1.35,front+.09,2.3,2.7,.27,'wood');
    box(x,1.25,front+.24,2,2.5,.05,'glassLight');
    box(x,1.25,front+.29,.09,2.5,.09,'wood');
    box(x+.21,1.25,front+.36,.12,.32,.08,'gold');
    if(name)sign(name,x,3.65,front+.48,Math.min(w-2,8),1.05,'#702e28');
    if(awning) {
      box(x,3.1,front+1.1,w-1,.22,2.2,'tile');
      for(let i=0;i<14;i++) {
        const span=(w-1)/14;
        const dx=x+(i-6.5)*span;
        box(dx,2.67,front+2.16,span-.052,.65,.085,'silk');
        box(dx,2.44,front+2.16,span-.05,.042,.092,'white');
      }
      for(const sx of [-1,1])box(x+sx*(w/2-.8),1.55,front+2,.15,3.1,.15,'wood',true);
    }
    if(Math.abs(x)<40) {
      const side=Math.sign(x);
      const near=z>-35 && z<20;
      pennant(x-side*(w/2+1.15),h*.52,z+d/2-1.2,side,
        near ? (side<0?'茶':'宿') : (side<0?'書':'市'),near?(side<0?'#b53224':'#19455c'):'#9b362a');
    }
  }
  building({x:-29,z:-12,w:20,d:23,h:12.5,color:'terracotta',floors:3,name:'PLUM  TEA  HOUSE',awning:true});
  building({x:30,z:-10,w:21,d:27,h:20,color:'cream',floors:5,name:'CLOUD  REST  INN'});
  building({x:-31,z:-56,w:23,d:24,h:18,color:'sage',floors:4,name:'CITY  ARCHIVES'});
  building({x:30,z:-56,w:24,d:24,h:14.5,color:'rose',floors:3,name:'KITE  MARKET',awning:true});
  building({x:-29,z:44,w:23,d:30,h:15.5,color:'cream',floors:4,name:'MERCER  HOUSE'});
  building({x:31,z:43,w:24,d:28,h:10.5,color:'sage',floors:2,name:'MARKET  HALL',awning:true});
  building({x:-55,z:-55,w:17,d:26,h:24,color:'sand',floors:6});
  building({x:56,z:-56,w:14,d:25,h:27,color:'blue',floors:7});
  building({x:-55,z:45,w:16,d:27,h:11.5,color:'rose',floors:3,name:'BOOKS & PAPER'});
  building({x:56,z:45,w:14,d:29,h:18,color:'terracotta',floors:4});
  // A little corner workshop gives the east side a less monumental scale.
  building({x:54,z:-7,w:15,d:20,h:7.5,color:'sand',floors:2,name:'POTTERY  WORKS',awning:true});

  // Civic clock tower anchors the view through the square from the spawn.
  box(0,1,-58,13,2,13,'sand',true);
  box(0,7,-58,10,12,10,'cream',true);
  box(0,14,-58,7.6,4,7.6,'terracotta',true);
  box(0,16.2,-58,9,0.7,9,'curb');
  box(0,19,-58,6.2,5.2,6.2,'cream',true);
  box(0,21.8,-58,7.5,0.8,7.5,'curb');
  roof(0,9,-58,15,15,2.25);
  roof(0,16.55,-58,12.2,12.2,2);
  roof(0,22,-58,10,10,2.35);
  cylinder(0,25.8,-58,.035,.17,3,'gold',6);
  for(let i=0;i<3;i++) cylinder(0,24.9+i*.45,-58,.45-i*.09,.45-i*.09,.18,'gold',8);
  // Deep vermilion frames and balustrades pick out each storey from afar.
  for(let edge=0;edge<4;edge++){
    const a=edge*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    const part=(u,y,v,w,h,d,mat)=>box(c*u+s*v,y,-58-s*u+c*v,w,h,d,mat,false,a);
    for(const [y,half,h] of [[5.1,5,7.8],[13.5,3.81,5.4],[19.65,3.1,4.22]]) {
      for(const side of [-1,1]){
        part(side*(half-.28),y,half,.54,h,.51,'cedar');
        part(side*(half-.28),y-h/2+.43,half,.56,.19,.54,'gold');
      }
      part(0,y+h/2-.46,half,half*2,.32,.55,'wood');
      if(y>10){
        part(0,y-h/2+.31,half+.6,half*2+1.72,.21,1.6,'wood');
        for(let k=-5;k<=5;k++)part(k*(half+.64)/5,y-h/2+.86,half+1.19,.12,1.16,.13,'cedar');
        part(0,y-h/2+1.39,half+1.19,half*2+2.6,.16,.18,'cedar');
      }
      if(y!==13.5)for(const side of [-1,1])part(side*half*.51,y+.27,half+.018,half*.45,h*.47,.12,'glassLight');
    }
  }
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
  clockFace(0,14,-54.12,0);clockFace(3.88,14,-58,Math.PI/2);clockFace(-3.88,14,-58,-Math.PI/2);
  sign('GALE  SQUARE',0,4.2,-52.82,8,1);
  box(0,1.5,-52.91,2.8,3,0.14,'dark');
  box(0,4.95,-52.8,3.8,0.35,0.8,'sand');

  // Turquoise pool with hand-painted refracted light. The main spouts and
  // their expanding white rings share one impact circle around the basin.
  const pool=painted(512,(ctx,size)=>{
    ctx.fillStyle='#3dbabf';ctx.fillRect(0,0,size,size);
    for(let i=0;i<620;i++){
      const x=random()*size,y=random()*size,r=3+random()*27;
      ctx.strokeStyle=i%3?'#d7fcda66':'#047f9b77';
      ctx.lineWidth=random()*3+.9;
      ctx.beginPath();
      ctx.moveTo(x,y);ctx.quadraticCurveTo(x+.5*r,y-9,x+r,y-4);ctx.stroke();
    }
    for(const r of [238,247]){
      ctx.strokeStyle='#dafaf9';ctx.lineWidth=2.5;
      ctx.beginPath();ctx.arc(256,256,r,0,2*Math.PI);ctx.stroke();
    }
  });
  mats.water=new THREE.MeshStandardMaterial({map:pool,roughness:.25});
  cylinder(0,.27,-11,4.5,4.7,.54,'sand',32,true);
  cylinder(0,.5,-11,4.56,4.58,.08,'cedar',32);
  cylinder(0,.68,-11,4.53,4.53,.29,'curb',32);
  cylinder(0,.76,-11,4.18,4.18,.14,'water',40);
  cylinder(0,1.17,-11,.7,1,1.1,'sand',14);
  cylinder(0,1.65,-11,1.56,1.31,.24,'tile',20);
  cylinder(0,1.79,-11,2.2,1.55,.36,'curb',20);
  cylinder(0,1.92,-11,2.25,2.22,.08,'gold',20);
  cylinder(0,2.15,-11,.3,.45,.5,'sand',14);
  cylinder(0,2.51,-11,1.15,.65,.28,'curb',16);
  cylinder(0,2.76,-11,.12,.2,.35,'gold',8);
  const waterMat=new THREE.MeshStandardMaterial({color:0xb3fbff,transparent:true,opacity:.76,roughness:.25});
  const jets=8;
  const arc=new THREE.QuadraticBezierCurve3(new THREE.Vector3(.5,2.61,0),new THREE.Vector3(1.9,3.15,0),new THREE.Vector3(2.82,.83,0));
  const streams=new THREE.InstancedMesh(new THREE.TubeGeometry(arc,16,.038,6,false),waterMat,jets);
  const ripples=new THREE.InstancedMesh(new THREE.RingGeometry(.89,1,24),waterMat,jets*2);
  const impacts=[];
  for(let i=0;i<jets;i++){
    const a=i*Math.PI*2/jets;
    transform.position.set(0,0,-11);transform.rotation.set(0,-a,0);transform.updateMatrix();
    streams.setMatrixAt(i,transform.matrix);
    impacts.push([2.82*Math.cos(a),2.82*Math.sin(a)-11]);
  }
  ripples.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  world.add(streams,ripples);
  function updateRipples(time){
    transform.rotation.set(-Math.PI/2,0,0);
    for(let i=0;i<jets*2;i++){
      const [x,z]=impacts[i%jets];
      const phase=(time*1.42+(i%jets)*.36+(i>=jets ? .5 : 0))%1;
      transform.position.set(x,.838,z);
      transform.scale.setScalar(.045+phase*.43);
      transform.updateMatrix();ripples.setMatrixAt(i,transform.matrix);
    }
    ripples.instanceMatrix.needsUpdate=true;
    waterMat.opacity=.76+Math.sin(time*2.1)*.07;
  }
  updateRipples(0);
  transform.scale.setScalar(1);
  // Park, low planters and an unmistakable walking loop west of the square.
  box(-51,0.045,-12,21,0.08,27,'grass');
  box(-51,0.09,-11,3,0.1,29,'paving');box(-51,0.09,-13,22,0.1,2.7,'paving');
  box(-51,0.055,-26.6,22,0.1,1.2,'paving');
  // Hand-painted cutout boughs. Clustered leaf strokes build a scalloped
  // canopy, then crossed cards give it depth from every walking direction.
  function crownMaterial(tones) {
    const map=painted(512,ctx=>{
      for(let i=0;i<145;i++) {
        const a=random()*Math.PI*2, r=185*Math.sqrt(random());
        const x=256+Math.cos(a)*r, y=262+Math.sin(a)*r;
        ctx.fillStyle=tones[0];
        ctx.beginPath();ctx.arc(x,y,38,0,Math.PI*2);ctx.fill();
      }
      const tufts=[];
      for(let i=0;i<320;i++){
        const a=random()*Math.PI*2,r=205*Math.sqrt(random());
        tufts.push([255+Math.cos(a)*r,255+Math.sin(a)*r]);
      }
      tufts.sort((a,b)=>b[1]-a[1]);
      for (const [x,y] of tufts) {
        const shade=Math.min(2, Math.floor((530-y-x*.25)/170+random()*.75));
        for(let k=0;k<35;k++){
          const a=random()*Math.PI*2, r=random()*42;
          const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
          const tone=Math.max(0,Math.min(4,shade + (dy < 1 ? 1 : 0) + (random()<.15?1:0)));
          ctx.fillStyle=tones[tone];
          ctx.beginPath();ctx.ellipse(x+dx,y+dy,4+random()*9,3+random()*4,a,0,Math.PI*2);ctx.fill();
        }
      }
    });
    return new THREE.MeshStandardMaterial({map,alphaTest:.48,side:THREE.DoubleSide,roughness:1});
  }
  const green=crownMaterial(['#173e31','#206535','#469238','#8abe3a','#cede5b']);
  const pink=crownMaterial(['#98456d','#ce5e8e','#f38da5','#ffbec6','#fff1db']);
  const foliage = new Map([[green,[]],[pink,[]]]);
  function crown(x,y,z,r,h,mat=green) {
    const cards=foliage.get(mat);
    const twist=random()*Math.PI;
    for(let j=0;j<4;j++) {
      transform.position.set(x,y,z);
      transform.scale.set(r*2.23,h*2.13,1);
      transform.rotation.set(j===3?-Math.PI/2:(random()-.5)*.7,twist+j*Math.PI/3,0,'YXZ');
      transform.updateMatrix();cards.push(transform.matrix.clone());
    }
  }
  function tree(x,z,size=1,mat=green) {
    cylinder(x,1.93*size,z,.16*size,.38*size,3.86*size,'trunk',8,true);
    for(let i=0;i<5;i++){
      const a=i*2.4+x, dx=Math.cos(a),dz=Math.sin(a);
      const lift=3.68+(i%3)*.52;
      const limb=cylinder(x+dx*.85*size,(lift-.72)*size,z+dz*.85*size,.081*size,.174*size,2.38*size,'trunk',6);
      limb.rotation.set(0,-a,-.87,'YXZ');
      crown(x+dx*1.61*size,lift*size,z+dz*1.61*size,2.15*size,1.48*size,mat);
    }
    crown(x,5.17*size,z,2.48*size,1.79*size,mat);
  }
  for(const [x,z,s] of [[-57,-22,1.1],[-44,-22,.95],[-57,-5,1.1],[-44,-4,.9],[-54,0,.8],[-46,-17,.8]])tree(x,z,s);
  function planter(x,z,w=3.5,d=2.4) {
    box(x,.4,z,w,.8,d,'sand',true);box(x,.82,z,w+.12,.16,d+.12,'curb');
    box(x,.92,z,w-.4,.12,d-.4,'ground');
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      crown(x+Math.cos(a)*w*.32,1.12,z+Math.sin(a)*d*.32,.77,.4+random()*.18);
    }
  }
  for(const side of [-1,1]){
    for(const z of [-21,1]){
      const x=side*12;
      planter(x,z,3,3);
      tree(x,z,z>0?1:1.16,z>0?pink:green);
    }
    for(const [x,z,s] of [[16,-10,1.4],[16,-26,1.3],[9,-41,1.7],[10,-48,1.45],[11,-64,1.6],[17,24,1.3],[15,44,1.5],[15,56,1.7],[43,-25,1.3],[43,2,1.35]])tree(x*side,z,s);
  }

  // Ribbed paper lanterns on drooping cords frame the two practice lanes.
  const lanternPaper=painted(128,(ctx,n)=>{
    const glow=ctx.createLinearGradient(0,0,0,n);
    glow.addColorStop(0,'#ab2423');glow.addColorStop(.45,'#ff8743');glow.addColorStop(1,'#c72e21');
    ctx.fillStyle=glow;ctx.fillRect(0,0,n,n);
    ctx.fillStyle='#7f271f83';
    for(let y=0;y<n;y+=10)ctx.fillRect(0,y,n,1.6);
  });
  const lanternMat=new THREE.MeshStandardMaterial({map:lanternPaper,emissive:0x59200a,roughness:1});
  const lanterns=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,10),lanternMat,14);
  let lanternIndex=0;
  function lantern(x,y,z,scale){
    transform.position.set(x,y,z);transform.rotation.set(0,0,0);
    transform.scale.set(.35*scale,.44*scale,.35*scale);transform.updateMatrix();
    lanterns.setMatrixAt(lanternIndex++,transform.matrix);
    for(const dir of [-1,1])cylinder(x,y+dir*.38*scale,z,.21*scale,.21*scale,.1*scale,'tile',10);
    cylinder(x,y-.53*scale,z,.035*scale,.06*scale,.23*scale,'gold',6);
  }
  for(const side of [-1,1]){
    const x=side*7.7;
    const cord=new THREE.QuadraticBezierCurve3(new THREE.Vector3(x,4.86,-2.3),new THREE.Vector3(x,3.47,-10.15),new THREE.Vector3(x,4.86,-18));
    world.add(new THREE.Mesh(new THREE.TubeGeometry(cord,18,.024,4,false),mats.wood));
    for(let i=1;i<=5;i++){
      const p=cord.getPoint(i/6);
      lantern(x,p.y-.31,p.z,.76);
    }
  }
  world.add(lanterns);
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
    lantern(hook,3.81,z,1);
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
  // Hooded stone lanterns along the outer lanes.
  function lamp(x,z) {
    cylinder(x,.19,z,.32,.44,.38,'sand',8,true);
    cylinder(x,1.09,z,.12,.17,1.5,'wood',8);
    box(x,1.84,z,.65,.13,.65,'wood');
    box(x,2.19,z,.54,.61,.54,'white');
    for(const dx of [-.265,.265])for(const dz of [-.265,.265])box(x+dx,2.21,z+dz,.05,.64,.05,'wood');
    cylinder(x,2.66,z,.19,.71,.35,'tile',8);
    cylinder(x,2.91,z,.06,.11,.2,'gold',8);
  }
  for(const z of [29,58]){lamp(-9.8,z);lamp(9.8,z);}
  for(const x of [-43,-18,18,44])lamp(x,6);
  lamp(-13,-25);lamp(13,-25);lamp(-10,-46);lamp(10,-46);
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

  // Open-front merchant booths along the old market streets.
  function booth(x,z,angle,cloth) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const part=(u,y,v,w,h,d,mat)=>box(x+u*c+v*s,y,z-u*s+v*c,w,h,d,mat,false,angle);
    part(0,.48,0,4,.96,1.72,'wood');
    part(0,1,0,4.18,.16,1.85,'sand');
    for(const side of [-1,1])part(1.94*side,1.8,-.65,.115,2.6,.115,'wood');
    for(let i=0;i<7;i++){
      const u=(i-3)*.62;
      part(u,2.99,0,.62,.15,2.28,i%2?cloth:'white');
      part(u,2.81,1.1,.61,.34,.095,i%2?cloth:'white');
      part(u,1.23,0,.52,.32,.97,i%3?'terracotta':'leafLight');
    }
    collider(x,1.5,z,Math.abs(c)*4.2+Math.abs(s)*2.1,3,Math.abs(s)*4.2+Math.abs(c)*2.1);
  }
  booth(-4.7,40,Math.PI/2,'cedar');booth(4.7,59,-Math.PI/2,'silk');
  booth(-38,11.1,0,'cedar');booth(44,17,Math.PI,'cedar');
  booth(-72,-9,Math.PI/2,'silk');booth(71,34,-Math.PI/2,'silk');
  booth(31,-32.3,Math.PI,'cedar');booth(-44,-37.8,0,'silk');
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
  // Rings of broken, forest-capped outcrops at two scales. Their profiles
  // deliberately leave a low saddle behind the central clock spire.
  for(const distant of [true,false]){
    const positions=[],colors=[],indices=[];
    const tint=new THREE.Color();
    const shades=distant?[0x8195aa,0x91a5b9,0xa7b8c6,0x719098]:[0x865f62,0xb77656,0xd99d6c,0x4b8446];
    const cols=distant?92:138;
    let lastHeight=0;
    for(let i=0;i<=cols;i++){
      const a=i*2*Math.PI/cols;
      const radius=(distant?168:133)+Math.sin(a*5)*5+random()*6;
      const height=(distant?42:24)+Math.sin(a*9+1.2)*7+Math.sin(a*15)*4+random()*7;
      const sx=Math.cos(a), sz=Math.sin(a);
      for(let band=0;band<5;band++){
        const r=radius+[0,5,7,9,14][band]+random()*1.6;
        const top=height*[0,.43,.87,.97,1][band]-(band===0?4:0);
        positions.push(r*sx,top,r*sz);
        tint.setHex(shades[Math.min(band,3)]).multiplyScalar(.84+random()*.23);
        colors.push(tint.r,tint.g,tint.b);
        const k=positions.length/3-1;
        if(i && band) indices.push(k-6,k-1,k-5,k-5,k-1,k);
      }
      if(!distant && lastHeight) crown((radius+8)*sx,(height+lastHeight)/2,(radius+8)*sz,8,3.7);
      lastHeight=height;
    }
    // Close the seam of the procedurally varied profile.
    positions.splice(cols*15,15,...positions.slice(0,15));
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    world.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1})));
  }
  // A low fringe of treetops softens the perimeter without hiding the ridges.
  for(const side of [-1,1]) for(let p=-84;p<=84;p+=7) {
    crown(p,3.6,side*(90+random()*4),6,3.4+random()*3);
    crown(side*(90+random()*4),3.6,p,6,3.4+random()*3);
  }
  for(const {geometry,mat,parts} of cylinders.values()) {
    const group=new THREE.InstancedMesh(geometry,mat,parts.length);
    parts.forEach((item,index)=>{item.updateMatrix();group.setMatrixAt(index,item.matrix);});
    group.castShadow=group.receiveShadow=true;
    world.add(group);
  }
  const card=new THREE.PlaneGeometry();
  for(const [material,matrices] of foliage) {
    const group=new THREE.InstancedMesh(card,material,matrices.length);
    matrices.forEach((matrix,i)=>group.setMatrixAt(i,matrix));
    group.castShadow=group.receiveShadow=true;
    world.add(group);
  }
  // Commit all box batches in one draw call per material, including the facades.
  for(const [material,items] of batches) {
    const mesh=new THREE.InstancedMesh(unitBox,material,items.length);
    for(let i=0;i<items.length;i++) {
      const p=items[i];transform.position.set(p.x,p.y,p.z);transform.rotation.set(0,p.rotation,0);transform.scale.set(p.w,p.h,p.d);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
    }
    // Coplanar paving slabs receive building shadows without shadowing each other.
    mesh.castShadow=material!==mats.curb && material!==mats.ground && material!==mats.paving;
    mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();world.add(mesh);
  }
  return {colliders,spawn:{x:0,y:0,z:10.5},update:updateRipples};
}
