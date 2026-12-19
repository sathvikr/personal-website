// The joint locations belong to the combat rig. Shape the clothes around them so
// a change of costume doesn't move the strike points or the soles of the feet.
export function createCostume(THREE, body, firstPersonGroup, material) {
  const skin = material(0xffddc8);
  const warm = material(0xeab098);
  const shirt = material(0x515d91);
  const fold = material(0x354272);
  const lining = material(0x252b4b);
  const shorts = material(0xf1f1ec);
  const cuff = material(0xc2c8d4);
  const bandage = material(0xe1e3e1);
  const sandal = material(0x253557);
  const sole = material(0x141a2e);
  const leather = material(0x493c41);
  const stitch = material(0x8a7063);
  const unitSphere = new THREE.SphereGeometry(1, 14, 10);

  function pivot(parent, x, y, z = 0) {
    const joint = new THREE.Group();
    joint.position.set(x, y, z);
    parent.add(joint);
    return joint;
  }
  function mesh(parent, geometry, mat, detail = false) {
    const part = new THREE.Mesh(geometry, mat);
    part.castShadow = !detail;
    part.receiveShadow = true;
    part.userData.noInk = detail;
    parent.add(part);
    return part;
  }
  function oval(parent, mat, center, radii, detail = false) {
    const part = mesh(parent, unitSphere, mat, detail);
    part.position.set(...center);
    part.scale.set(...radii);
    return part;
  }

  // Stack elliptical sections along the bone. An exponent below 1 flattens
  // broad fabric panels without making the cross-section rectangular.
  // Each row is [height, half width, half depth, center Z, center X].
  function loft(parent, mat, rows, {power = 1, tilt = 0, detail = false, open = false, sides = 20} = {}) {
    const vertices = [], indices = [];
    const curve = x => Math.sign(x) * Math.abs(x) ** power;
    for (const [y, rx, rz = rx, z = 0, x = 0] of rows) {
      const offset = vertices.length / 3;
      for (let i = 0; i < sides; i++) {
        const a = i * 2 * Math.PI / sides;
        const depth = rz * curve(Math.cos(a));
        vertices.push(x + rx * curve(Math.sin(a)), y + tilt * depth, z + depth);
        if (!offset) continue;
        const p = offset + i, q = offset + (i + 1) % sides;
        indices.push(p - sides, q - sides, p, p, q - sides, q);
      }
    }
    if (!open) {
      // Separate the cap vertices so flat ends don't distort the side normals.
      const last = vertices.length - 3 * sides;
      const bottom = vertices.length / 3, top = bottom + sides;
      vertices.push(...vertices.slice(0, 3 * sides), ...vertices.slice(last));
      for (let i = 1; i < sides - 1; i++) {
        indices.push(bottom, bottom + i + 1, bottom + i, top, top + i, top + i + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return mesh(parent, geometry, mat, detail);
  }

  const torso = pivot(body, 0, .97);
  const profile = [
    [-.049,.229,.152],[-.026,.232,.156],[.003,.218,.14],[.04,.228,.151],
    [.092,.207,.139],[.19,.219,.149],[.29,.231,.157],[.348,.252,.146],
    [.389,.226,.128],[.436,.134,.10],
  ];
  loft(torso, shirt, profile, {sides:32}).name = 'Indigo shirt';
  loft(torso, fold, [[-.049,.231,.154],[-.039,.233,.157]], {sides:32, detail:true});
  loft(torso, skin, [[.39,.099,.084],[.526,.084,.078],[.573,.104,.091]]);

  // The funnel collar drops under the chin and rises behind the jaw. Its
  // interior has its own inward-facing surface, visible when looking down.
  const collar = {tilt:.33, sides:32, open:true};
  loft(torso, shirt, [
    [.355,.139,.11],[.385,.184,.158],[.43,.212,.185],[.515,.232,.202],
    [.52,.228,.198],[.52,.213,.184],
  ], collar).name = 'Raised collar';
  loft(torso, lining, [[.52,.213,.184],[.43,.196,.169],[.395,.127,.118],[.39,.077,.071]], collar);
  loft(torso, fold, [[.379,.18,.156],[.395,.192,.168]], {...collar, detail:true});

  // Subdivide each patch so the center follows the cloth instead of clipping
  // through the curved chest. The two sides of the fan share a circular edge.
  function panel(mat, halfWidth, low, high, front = false) {
    const vertices = [], indices = [];
    const rows = 6;
    for (let i = 0; i <= 24; i++) {
      const t = Math.sin((i/24 - .5)*Math.PI), x = halfWidth*t;
      const bottom = low(t), top = Math.max(bottom, high(t));
      for (let j = 0; j <= rows; j++) {
        const y = bottom + (top - bottom) * j / rows;
        const k = profile.findIndex(row => row[0] > y);
        const a = profile[k-1], b = profile[k];
        const blend = (y-a[0]) / (b[0]-a[0]);
        const rx = a[1] + (b[1]-a[1])*blend, rz = a[2] + (b[2]-a[2])*blend;
        const z = rz * Math.sqrt(1 - (x/rx)**2) + .003;
        vertices.push(x, y, front ? -z : z);
        if (!i || !j) continue;
        const p = i*(rows+1) + j, q = p-rows-1;
        if (front) indices.push(q-1,q,p, q-1,p,p-1);
        else indices.push(q-1,p-1,p, q-1,p,q);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return mesh(torso, geometry, mat, true);
  }
  const arc = t => .104 * Math.sqrt(1 - t*t);
  panel(material(0xeb3438), .104, t => Math.max(.26-arc(t), .259-.039*t*t), t => .26+arc(t)).name = 'Red fan';
  panel(shorts, .093, t => .26-arc(t*.093/.104), t => .244-.031*t*t);
  panel(shorts, .018, () => .08, t => .26-arc(t*.018/.104));
  panel(fold, .15, t => .237 + .097*Math.abs(t), t => .314 + .02*t*t, true);

  // Belt, fitted sheath and a holster loop. The same kunai is reparented to
  // the wrist when equipped, leaving the empty case on the belt.
  loft(body, shorts, [[.773,.18,.114],[.813,.201,.143],[.903,.198,.138]], {power:.83});
  loft(body, leather, [[.878,.231,.151],[.919,.231,.151],[.952,.205,.138]], {power:.52});
  const beltMount = pivot(body, .134, .947, .205);
  beltMount.rotation.z = 2.22;
  const sheath = pivot(beltMount, 0, 0);
  sheath.rotation.y = -.32;
  loft(sheath, leather, [[.161,.068,.041],[.242,.098,.049],[.549,.023,.016],[.586,.009,.007]], {power:.76});
  loft(sheath, lining, [[.152,.072,.046],[.178,.079,.048]], {power:.76});
  loft(sheath, stitch, [[.232,.101,.052],[.266,.098,.051]], {power:.76});

  function fist(wrist, side) {
    const parent = pivot(wrist, 0, 0);
    parent.scale.setScalar(.86);
    loft(parent, skin, [
      [-.074,.038,.052],[-.055,.066,.079],[-.02,.071,.082],[.04,.065,.073],[.081,.047,.053],
    ], {power:.74, sides:16});
    for (let i = 0; i < 4; i++) {
      const size = .023 - Math.abs(i-1) * .0015;
      oval(parent, skin, [-side*.023,-.046 + (i===3 ? .009 : 0),-.059+i*.039], [.047,.035,size], true);
    }
    const thumb = oval(parent, skin, [-side*.063,.002,-.035], [.029,.051,.036]);
    thumb.rotation.x = -.65;
    thumb.rotation.z = -.26 * side;
  }

  function wraps(parent, start, end, wide, narrow) {
    const rows = [[start, wide]];
    const seams = 4;
    for (let i = 1; i <= seams; i++) {
      const t = i / seams, y = start + (end - start) * t;
      const radius = wide + (narrow - wide) * t;
      rows.push([y - .007, radius + .003], [y, radius]);
    }
    loft(parent, bandage, rows, {tilt:.12, sides:16});
    loft(parent, cuff, [[start-.004,wide],[start+.009,wide+.002]], {tilt:.12, sides:16, detail:true});
  }

  const arms = [], legs = [], firstPersonHands = [];
  const rest = () => [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  for (const side of [-1, 1]) {
    const arm = pivot(torso, side*.32, .34);
    arm.rotation.z = side*.1;
    loft(arm, shirt, [
      [-.192,.087,.092,0,-side*.038],[-.176,.091,.095,0,-side*.039],
      [-.116,.088,.098,0,-side*.044],[-.072,.094,.104,0,-side*.05],
      [-.01,.097,.111,0,-side*.063],[.031,.089,.103,0,-side*.073],
      [.059,.066,.086,0,-side*.084],[.074,.032,.046,0,-side*.107],
    ]);
    loft(arm, fold, [[-.194,.086,.091,0,-side*.038],[-.189,.089,.094,0,-side*.038]], {detail:true});
    loft(arm, skin, [[-.326,.048],[-.277,.055,.055,0,-side*.008],[-.217,.062,.064,0,-side*.023],[-.13,.067,.068,0,-side*.04]]);
    const elbow = pivot(arm, 0, -.30);
    loft(elbow, skin, [[-.278,.042,.043,-.012],[-.174,.044],[-.071,.059],[-.021,.058],[.039,.042]]);
    wraps(pivot(elbow,0,0,-.006), -.242, -.144, .053, .058);
    const hand = pivot(elbow, 0, -.292, -.012);
    hand.name = side === -1 ? 'Left fist' : 'Right fist';
    fist(hand, side);
    arms.push({arm, elbow, hand, side, base:rest()});

    const hip = pivot(body, side*.135, .86);
    loft(hip, shorts, [
      [-.288,.11,.13],[-.265,.117,.136],[-.204,.108,.124],[-.154,.116,.134],
      [-.093,.11,.131,0,-.013*side],[.048,.099,.136,0,-.019*side],
    ], {power:.84});
    loft(hip, cuff, [[-.292,.109,.129],[-.276,.115,.135]], {power:.84, detail:true});
    if (side === 1) {
      loft(hip, sandal, [[-.193,.113,.131],[-.119,.116,.138]], {power:.84});
      loft(hip, lining, [[-.235,.025,.058,0,.13],[-.204,.044,.082,0,.132],[-.056,.044,.082,0,.132]], {power:.58});
      loft(hip, fold, [[-.117,.051,.086,0,.133],[-.043,.05,.086,0,.133]], {power:.58});
      oval(hip, cuff, [.185,-.096,0], [.006,.012,.012], true);
    }
    loft(hip, skin, [[-.388,.065,.07],[-.332,.082,.086],[-.24,.092,.10]]);
    const knee = pivot(hip, 0, -.355);
    loft(knee, skin, [[-.216,.071],[-.122,.081],[-.053,.078],[-.016,.082,.091,-.009],[.045,.066]]);
    wraps(knee, -.31, -.112, .073, .092);
    loft(knee, sandal, [[-.387,.078,.085],[-.295,.079,.083],[-.288,.075,.081]]);
    const ankle = pivot(knee, 0, -.385);
    ankle.name = side === -1 ? 'Left foot' : 'Right foot';
    ankle.scale.x = .91;
    loft(ankle, sole, [[-.12,.109,.174,-.052],[-.112,.1175,.1775,-.052],[-.085,.117,.177,-.052]], {power:.72});
    loft(ankle, sandal, [[-.088,.112,.142,-.024],[-.048,.111,.138,-.024],[-.005,.095,.116,-.015],[.035,.077,.085]], {power:.78});
    for (let i=0; i<5; i++) {
      const radius = .024 - i*.0016;
      oval(ankle, i < 4 ? skin : warm, [side*(i*.039-.078),-.062,-.171+.002*i*i], [radius,radius+.003,.057], true);
    }
    legs.push({hip, knee, ankle, side, base:rest()});

    const fpHand = pivot(firstPersonGroup, side*.20, -.24, -.43);
    const palm = pivot(fpHand, 0, 0, -.055);
    palm.rotation.x = Math.PI / 2;
    palm.scale.setScalar(.78);
    fist(palm, side);
    const forearm = pivot(fpHand, 0, -.011, -.009);
    forearm.rotation.x = Math.PI / 2 + .52;
    forearm.scale.set(.86,1,.86);
    loft(forearm, skin, [[0,.046],[.095,.049],[.236,.069],[.333,.063],[.473,.078]]);
    wraps(forearm, .032, .146, .054, .064);
    loft(forearm, shirt, [[.355,.087],[.387,.093],[.66,.11]]);
    firstPersonHands.push({hand:fpHand, side});
  }
  return {torso, arms, legs, beltMount, firstPersonHands};
}
