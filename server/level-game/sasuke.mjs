// Facial lines live on the curved cheeks and jaw. The UVs on the rear of
// the head reuse the clear margin of the texture, under the hair.
function drawFeatures(THREE, expression) {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 512;
  const ctx = paper.getContext('2d');
  ctx.scale(2,2);
  ctx.fillStyle = '#ffddc8';
  ctx.fillRect(0,0,256,256);
  const ink = '#1b1824';
  const focused = expression === 'focus';
  function stroke(path, width, color = ink) {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  }
  function fill(path, color) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  function oval(x,y,rx,ry,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fill();
  }
  // A cool shadow under the fringe and a warm edge on the cheeks.
  fill('M15 30 L240 30 L233 180 L210 138 L203 70 L162 49 L146 111 L127 43 L83 70 L41 162 Z','#efb9a6');
  for (const mirror of [1,-1]) {
    ctx.save();
    if (mirror === -1) { ctx.translate(256,0); ctx.scale(-1,1); }
    fill('M33 146 Q43 172 71 179 L55 180 L45 171 Z','#f7bfa9');
    if (focused) fill('M48 99 Q63 92 110 120 Q83 110 48 99',ink);
    else fill('M48 101 Q69 80 105 103 Q74 87 48 101',ink);
    if (expression === 'blink') {
      stroke('M51 135 Q73 146 102 133',3.5);
    } else {
      const aperture = focused
        ? 'M51 115 Q78 112 103 128 L101 143 Q80 158 60 145 Q51 137 51 115Z'
        : 'M51 126 Q70 96 96 121 Q103 126 103 142 Q87 160 62 150 Q52 144 51 126Z';
      const shape = new Path2D(aperture);
      ctx.save();
      ctx.clip(shape);
      ctx.fillStyle = '#fffefa';
      ctx.fillRect(38,90,80,84);
      oval(81,132,17.9,19.8,'#171524');
      oval(81,139,14,11,'#3f3b4b');
      oval(81,129,14.5,16.7,'#0c0b12');
      oval(73,123,3.6,4.1,'#ffffff');
      oval(88,142,1.7,1.7,'#c7d7e8');
      ctx.restore();
      fill(focused ? 'M45 108 Q68 108 104 126 L104 130 Q76 115 51 119Z'
        : 'M45 118 L50 120 Q74 92 98 120 L104 132 Q85 98 55 127 L54 136 Z',ink);
      stroke('M57 146 Q76 162 100 145',1.6,'#633c3a');
      if (!focused) stroke('M58 109 Q76 96 94 111',1.7,'#9f6757');
    }
    ctx.restore();
  }
  fill('M125 156 L119 166 L128 171 L132 168 L123 165 Z','#d99b86');
  stroke('M121 166 L126 169',1.65,'#875447');
  stroke(focused ? 'M106 192 Q128 188 149 191' : 'M99 185 Q120 197 155 183',2.25,'#5b3235');
  if (!focused) stroke('M153 182 L157 185',1.5,'#683e44');
  stroke('M120 199 L134 198',1.7,'#ecb4a1');
  const map = new THREE.CanvasTexture(paper);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function createHead(THREE, torso, material) {
  const head = new THREE.Group();
  head.name = 'Kid Sasuke head';
  head.position.set(0,.499,-.018);
  head.scale.set(1,1.055,1);
  torso.add(head);
  const skin = material(0xffddc8), earShadow = material(0xd59782);
  const face = material(0xffddc8);
  face.userData.face = true;
  const expressions = typeof document === 'undefined' ? null
    : ['smile', 'focus', 'blink'].map(mood => drawFeatures(THREE, mood));
  if (expressions) {
    face.color.setHex(0xffffff);
    face.map = expressions[0];
  }
  function part(geometry, mat, x=0, y=0, z=0) {
    const obj = new THREE.Mesh(geometry, mat);
    obj.castShadow = true;
    obj.position.set(x,y,z);
    head.add(obj);
    return obj;
  }
  function rounded(size, pos, mat) {
    const obj = part(new THREE.SphereGeometry(1,24,16),mat,...pos);
    obj.scale.set(...size);
    return obj;
  }

  // Each row is height, cheek width, front depth and rear depth. Strong
  // curvature at the sides leaves the eye line broad in three-quarter view.
  const rows = [
    [-.027,.006,.127,-.118],[-.021,.048,.148,-.076],[.004,.091,.171,.017],
    [.047,.145,.186,.107],[.092,.174,.192,.148],[.129,.19,.193,.178],
    [.17,.197,.191,.187],[.23,.2,.185,.19],[.287,.198,.168,.183],
    [.344,.182,.132,.155],[.391,.147,.095,.12],[.428,.07,.057,.068],[.44,.001,.003,.005],
  ];
  const vertices=[], uv=[], faces=[];
  const sides=64;
  for (let j=0;j<rows.length;j++) {
    const [y,w,d,rear] = rows[j];
    for (let i=0;i<=sides;i++) {
      const theta = (i/sides-.5)*2*Math.PI;
      const c = Math.cos(theta);
      const x = w*Math.sin(theta);
      const z = (rear-d)/2 - (rear+d)/2 * Math.sign(c) * Math.pow(Math.abs(c),.67);
      vertices.push(x,y,z);
      uv.push(c>=0 ? .5-x/.465 : 0, (y+.064)/.469);
      if (j && i) {
        const n=j*(sides+1)+i;
        faces.push(n-sides-2,n-1,n, n-sides-2,n,n-sides-1);
      }
    }
  }
  const skull = new THREE.BufferGeometry();
  skull.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
  skull.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  skull.setIndex(faces);
  skull.computeVertexNormals();
  part(skull,face).name = 'Face';
  for (const side of [-1,1]) {
    const ear = rounded([.032,.059,.033],[side*.193,.141,-.005],skin);
    ear.rotation.z = -side*.25;
    rounded([.015,.037,.022],[side*.211,.143,-.017],earShadow);
    rounded([.01,.021,.014],[side*.209,.14,-.033],skin);
  }
  // A low ridge preserves the profile while the nose line is drawn on the skin.
  const nose = part(new THREE.ConeGeometry(.013,.024,5),skin,0,.105,-.19);
  nose.rotation.x=-1.82;

  const night = material(0x1e2436), navy=material(0x252f45), blue=material(0x30394e);
  for (const mat of [night,navy,blue]) mat.userData.hair = true;
  rounded([.224,.207,.205],[0,.292,.046],navy);
  rounded([.207,.19,.156],[0,.206,.104],night);

  // Taper curved cross sections from a broad root into a sharp, swept point.
  // The rear and side locks each follow the contour of the skull at the root.
  function lock(start, mid, end, width, thickness, mat, angle=0) {
    const curve = new THREE.QuadraticBezierCurve3(...[start,mid,end].map(p=>new THREE.Vector3(...p)));
    const verts=[], indices=[];
    const sections = 8, segments=8;
    const across = new THREE.Vector3(Math.cos(angle),0,Math.sin(angle));
    const u = new THREE.Vector3(), v = new THREE.Vector3(), point = new THREE.Vector3();
    for (let i=0;i<=sections;i++) {
      const t=i/sections, center=curve.getPoint(t), tangent=curve.getTangent(t);
      v.crossVectors(tangent,across).normalize();
      u.crossVectors(v,tangent).normalize();
      const s=Math.max(.004,(1-t)*(.99+(end[2]>0 ? .49 : 1.04)*t));
      for(let k=0;k<segments;k++){
        const r=k*Math.PI*2/segments;
        point.copy(center).addScaledVector(u,width*s*Math.cos(r)).addScaledVector(v,thickness*s*Math.sin(r));
        verts.push(point.x,point.y,point.z);
        if (i) {
          const a=i*segments+k,b=i*segments+(k+1)%segments;
          indices.push(a-segments,b-segments,b,a-segments,b,a);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    part(geo,mat);
  }
  // Layered fan at the nape, visible from the normal chase camera.
  for (const side of [-1,1]) {
    const x = side;
    lock([x*.09,.215,.152],[x*.125,.134,.232],[x*.133,.024,.263],.086,.071,night);
    lock([x*.139,.239,.114],[x*.191,.192,.21],[x*.242,.115,.287],.072,.069,night,x*.42);
    lock([x*.15,.277,.127],[x*.212,.256,.239],[x*.292,.245+x*.008,.345],.091,.064,navy,x*.37);
    lock([x*.123,.322,.119],[x*.198,.335,.245],[x*.283,.396+x*.02,.354],.099,.074,navy,x*.35);
    lock([x*.09,.364,.08],[x*.145,.413,.222],[x*.233,.52+x*.012,.289],.102,.075,navy,x*.1);
    lock([x*.026,.393,.053],[x*.057,.464,.156],[x*.128,.577-x*.014,.253],.091,.072,navy);
    lock([x*.057,.313,.167],[x*.107,.295,.249],[x*.14,.357+x*.024,.344],.087,.062,navy);
    // Sideburns: one broad dark inner lock and a narrower outside strand.
    lock([x*.162,.34,-.038],[x*.242,.225,-.084],[x*.216,.018,-.075],.074,.054,night,x*.96);
    lock([x*.134,.373,-.104],[x*.165,.281,-.206],[x*.185,-.03,-.141],.064,.043,navy,x*.58);
    lock([x*.153,.344,-.082],[x*.222,.249,-.157],[x*.232,.097,-.109],.052,.034,navy,x*.78);
  }
  lock([0,.242,.155],[-.022,.161,.27],[.026,.103,.315],.118,.068,night);
  lock([.03,.25,.19],[-.03,.222,.264],[-.076,.25,.369],.113,.079,night);
  lock([-.01,.326,.148],[-.012,.382,.274],[.014,.448,.377],.115,.082,navy);
  lock([0,.359,.115],[.01,.45,.222],[-.018,.547,.298],.102,.069,navy);
  // The central part exposes the forehead, with an uneven V between two long bangs.
  lock([.039,.434,-.052],[.101,.386,-.198],[.14,.213,-.184],.094,.061,navy,.22);
  lock([-.036,.438,-.045],[-.121,.393,-.173],[-.155,.216,-.182],.095,.057,navy,-.2);
  lock([-.022,.432,-.064],[-.051,.336,-.193],[-.024,.19,-.212],.047,.037,navy);
  lock([.027,.427,-.061],[.047,.38,-.17],[.076,.274,-.199],.042,.029,navy);
  lock([.015,.437,-.018],[.014,.502,.096],[.038,.559,.173],.084,.045,blue);
  function express(time, ready) {
    if (!expressions) return;
    face.map = expressions[time % 4.35 > 4.24 ? 2 : ready ? 1 : 0];
  }
  return {head,express};
}
