import * as THREE from './three.module.js';

// Keep Three's material maps, instance colors, fog, and shadow sampling.
// Remap lighting into a cool shadow, a broad midtone, and a narrow sunlit band.
function paint(root, hero, seen) {
  root.traverse(part => {
    if (!part.isMesh) return;
    const materials = Array.isArray(part.material) ? part.material : [part.material];
    for (const mat of materials) {
      if (!mat.isMeshStandardMaterial || seen.has(mat)) continue;
      seen.add(mat);
      const style = mat.userData.face ? 'FACE' : mat.userData.hair ? 'HAIR' : hero ? 'HERO' : 'WORLD';
      mat.defines = {...mat.defines, ['INK_' + style]: 1};
      mat.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <shadowmap_pars_fragment>',
            '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
          .replace('#include <opaque_fragment>', `
            vec3 lightDir = directionalLights[0].direction;
            float diffuseAngle = dot(normal,lightDir);
            float edgeWidth = clamp(fwidth(diffuseAngle),.012,.08);
            float lit = smoothstep(-.09-edgeWidth,-.09+edgeWidth,diffuseAngle);
            float highlight = smoothstep(.65-edgeWidth,.65+edgeWidth,diffuseAngle);
            float rim = smoothstep(.65,.89,1.-abs(dot(normal,normalize(vViewPosition))));
            vec3 paint = diffuseColor.rgb;
            #ifdef INK_WORLD
              float clearSky = getShadowMask();
              vec3 shade = mix(vec3(.49,.57,.78),vec3(1.04,.99,.96),(.63*lit+.37*highlight)*clearSky);
              outgoingLight = paint*(shade+.12) + totalEmissiveRadiance;
              outgoingLight += vec3(.022,.031,.068)*(1.-lit*clearSky);
            #elif defined(INK_FACE)
              // Keep the features readable when the character turns away from the sun.
              outgoingLight = paint*mix(vec3(.86,.80,.87),vec3(1.04,1.01,1.),smoothstep(-.78,-.68,diffuseAngle));
            #elif defined(INK_HAIR)
              outgoingLight = paint*(.57+.47*lit+.21*highlight) + vec3(.018,.029,.046)*rim*lit;
            #else
              vec3 dye = mix(vec3(.47,.48,.68),vec3(1.,.98,1.),lit);
              outgoingLight = paint*(dye+highlight*.12) + rim*vec3(.055,.077,.11)*lit + totalEmissiveRadiance;
            #endif
            #include <opaque_fragment>
          `);
      };
    }
  });
}

// Wind-scattered cloud banks, drawn on a shell that always follows the eye.
function createSky(scene) {
  const time = {value:0};
  const shell = new THREE.Mesh(new THREE.SphereGeometry(350,48,24), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, uniforms:{time},
    vertexShader:`
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 direction;
      float hash(vec2 p) {
        vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      float banks(vec2 p) {
        return noise(p)*.52+noise(p*2.25)*.27+noise(p*5.77)*.14+noise(p*14.3)*.07;
      }
      void main(){
        vec3 d=normalize(direction);
        float h=max(0.,d.y);
        vec3 sky=mix(vec3(.77,.91,1.),vec3(.08,.41,.87),smoothstep(.01,.56,h));
        sky=mix(sky,vec3(.025,.17,.58),smoothstep(.5,1.,h));
        vec2 p=d.xz/(h+.09)*1.35+vec2(time*.007,1.);
        float mass=banks(p);
        vec3 cloud=mix(vec3(.68,.8,.94),vec3(1.,.99,.94),smoothstep(.535,.58,mass+.055*noise(p*4.)));
        sky=mix(sky,cloud,smoothstep(.49,.515,mass)*smoothstep(.01,.18,h));
        sky+=vec3(.6,.45,.22)*pow(max(dot(d,normalize(vec3(-.56,.8,.41))),0.),26.);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  }));
  shell.renderOrder=100;
  shell.frustumCulled=false;
  scene.add(shell);
  return (camera,t) => { shell.position.copy(camera.position);time.value=t; };
}

function createPetals(scene) {
  const geometry = new THREE.SphereGeometry(1,6,4);
  const petals = new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({color:0xffb9c7}),96);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled=false;
  scene.add(petals);
  const pose = new THREE.Object3D();
  return time => {
    for (let i=0;i<petals.count;i++) {
      const phase = i*2.399, age = (time*(.63+.22*Math.cos(i))+i*1.003)%7;
      pose.position.set((i%2 ? -12 : 12)+Math.sin(phase)*3+age*.56+Math.sin(time+phase),
        6.9-age+.18*Math.sin(phase+time*1.4),
        (i%4 < 2 ? 1 : -21)+Math.cos(i*4.11)*4+Math.sin(phase+time)*1.1);
      pose.rotation.set(time*2.3+phase,phase+time,.6*Math.sin(time*2+phase));
      const size=(.034+.01*Math.cos(i))*Math.min(1,(7-age)*3,age*3);
      pose.scale.set(size,size*.15,size*.57);
      pose.updateMatrix();
      petals.setMatrixAt(i,pose.matrix);
    }
    petals.instanceMatrix.needsUpdate=true;
  };
}

// A single full-screen pass traces depth discontinuities. Opposite samples
// cancel on flat slopes so paving doesn't acquire dark stripes at grazing angles.
function createInkPass(renderer,camera,isTouch) {
  const target = new THREE.WebGLRenderTarget(1,1,{
    colorSpace: THREE.SRGBColorSpace,
    samples: isTouch ? 0 : Math.min(4,renderer.capabilities.maxSamples),
    depthTexture: new THREE.DepthTexture(1,1,THREE.UnsignedIntType),
  });
  const ink = new THREE.Scene(), screen = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const dimensions = new THREE.Vector2();
  const uniforms = {
    art:{value:target.texture}, depthMap:{value:target.depthTexture},
    pixel:{value:new THREE.Vector2()}, nearFar:{value:new THREE.Vector2(camera.near,camera.far)},
    hands:{value:false},
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){ coord=uv;gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D art, depthMap;
      uniform vec2 pixel,nearFar;
      uniform bool hands;
      float rangeAt(vec2 uv) {
        float d = texture2D(depthMap,uv).r;
        if(hands && d<.5) return .038/(1.001-2.*d);
        return nearFar.x*nearFar.y/(nearFar.y-d*(nearFar.y-nearFar.x));
      }
      void main() {
        float z=rangeAt(coord);
        vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
        float x=rangeAt(coord+dx)+rangeAt(coord-dx)-2.*z;
        float y=rangeAt(coord+dy)+rangeAt(coord-dy)-2.*z;
        float contrast=max(abs(x),abs(y))/max(z,.02);
        float line=smoothstep(.017,.068,contrast);
        float nearInk=1.-smoothstep(3.,9.,z);
        float strength=mix(.29,.87,nearInk)*(1.-smoothstep(16.,66.,z));
        vec3 color=texture2D(art,coord).rgb;
        vec3 pencil=min(vec3(.009,.012,.031),color*.52);
        color=mix(color,pencil,strength*line);
        vec2 center=coord-.5;
        color*=1.03-.29*dot(center,center);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  ink.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),material));
  return {
    resize() {
      renderer.getDrawingBufferSize(dimensions);
      target.setSize(dimensions.x,dimensions.y);
      uniforms.pixel.value.setScalar(Math.max(1.,renderer.getPixelRatio()*.86)).divide(dimensions);
    },
    begin() {renderer.setRenderTarget(target);},
    finish(firstPerson) {
      uniforms.hands.value=firstPerson;
      renderer.setRenderTarget(null);
      renderer.render(ink,screen);
    },
  };
}

export function createArt(renderer,scene,camera,avatar,isTouch) {
  const seen = new Set();
  paint(avatar.group,true,seen);
  paint(avatar.firstPersonGroup,true,seen);
  paint(scene,false,seen);
  const sky = createSky(scene), petals=createPetals(scene);
  const ink = createInkPass(renderer,camera,isTouch);
  // The city-wide shadow map cannot resolve individual sandals. A soft spot
  // at each sole fades as the foot lifts, with no floating shadow during jumps.
  const shadows = ['Left foot','Right foot'].map(name=>{
    const foot = avatar.group.getObjectByName(name);
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(.32,.47),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{strength:{value:0}},
      vertexShader:`varying vec2 p;
        void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader:`varying vec2 p; uniform float strength;
        void main(){ gl_FragColor=vec4(.055,.033,.068,strength*(1.-smoothstep(.25,1.,dot(p,p))));
          #include <colorspace_fragment>
        }`,
    }));
    spot.rotation.x=-Math.PI/2;
    avatar.group.add(spot);
    return {foot,spot};
  });
  return {
    resize:ink.resize,
    render(time,firstPerson,grounded) {
      sky(camera,time);
      petals(time);
      for(const {foot,spot} of shadows){
        spot.visible = grounded && !firstPerson;
        if (!spot.visible) continue;
        foot.localToWorld(spot.position.set(0,-.12,-.05));
        avatar.group.worldToLocal(spot.position);
        spot.material.uniforms.strength.value=.41*(1-THREE.MathUtils.smoothstep(spot.position.y,0,.16));
        spot.position.y=.006;
      }
      ink.begin();
      renderer.render(scene,camera);
      if(firstPerson) {
        // Reserve the front half of the depth range for the viewmodel. The
        // world depths remain available to the line pass behind the hands.
        renderer.autoClear=false;
        renderer.shadowMap.autoUpdate=false;
        camera.layers.set(1);
        const p=camera.projectionMatrix.elements;
        const z=p[10], w=p[14];
        p[10]=z*.5+.5; p[14]=w*.5;
        renderer.render(scene,camera);
        p[10]=z; p[14]=w;
        camera.layers.set(0);
        renderer.autoClear=true;
        renderer.shadowMap.autoUpdate=true;
      }
      ink.finish(firstPerson);
    },
  };
}
