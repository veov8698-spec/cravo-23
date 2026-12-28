import * as T from '../three.module.min.js';

// Pele mobile: cache em UV do que acompanha a pele. A luz, o toque, os líquidos
// e a câmera continuam ao vivo. Cada lesão guarda só seus triângulos vizinhos.
export function surfaceCache(U, common, color, nz, sh, lights) {
  const size = navigator.deviceMemory <= 3 ? 1536 : 2048;
  const rt = new T.WebGLRenderTarget(size, size, { count: 3, depthBuffer: false });
  const scene = new T.Scene(), camera = new T.Camera();
  const start = color.indexOf('// pressão da ferramenta'), end = color.indexOf('// pastas e líquidos');
  if (start < 0 || end <= start) throw Error('Trecho de pele UV ausente');
  const staticColor = color.slice(0, start) + color.slice(color.indexOf('red=red*', start), end);
  const material = new T.ShaderMaterial({
    uniforms: { ...U, uNz: nz, uFlush: { value: 0 } }, side: T.DoubleSide, depthTest: false, depthWrite: false,
    glslVersion: T.GLSL3,
    vertexShader: `
      attribute vec3 aFA;
      varying vec3 vRest,vRN,vFA; varying vec2 vSU;
      void main(){ vRest=position; vRN=normal; vFA=aFA; vSU=uv; gl_Position=vec4(uv*2.-1.,0.,1.); }`,
    fragmentShader: `
      ${common.replaceAll('vViewPosition','vRest')}
      layout(location=0) out vec4 albedo;
      layout(location=1) out vec4 slope;
      layout(location=2) out vec4 surface;
      void main(){
        if(vFA.x<.999) discard;
        ${staticColor}
        vec3 rn=normalize(vRN);
        vec3 g=lg+gg*(1.-headM*.85)*(1.-smoothstep(.1,.6,length(lg))*.4);
        g-=rn*dot(g,rn);
        vec3 n=normalize(rn-g);
        vec2 dr=vec2(dFdx(rel.r),dFdy(rel.r))*uAge*.16+vec2(dFdx(detR),dFdy(detR))*.021;
        n=bump(n,-dr,1.);
        float rough=mix(.56-.12*pz+(1.-cav)*.22-red*.05,.46,lipm);
        rough=mix(rough,.30,headM*(1.-plug*.4));
        if(bhW>.01) rough=mix(rough,bhR/bhW,clamp(bhW,0.,1.));
        float film=(.45+.75*pz)*(.55+.6*vn(vRest*3.1))+lipm*.75;
        if(bhW>.01) film=mix(film,bhF/bhW,clamp(bhW,0.,1.));
        albedo=vec4(sqrt(max(base,vec3(0.))),1.);
        slope=vec4((n-rn)*.49+.5,rough);
        surface=vec4(film*.5,max(headM,plug),bl,(.81+.19*cav)*(1.-hole*.75));
      }`
  });
  const mesh = new T.Mesh(new T.BufferGeometry(), material);
  mesh.frustumCulled = false; scene.add(mesh);
  let initial = true, source, idx, positions, list, regions, seen, stamp = 0;
  const blocks = [];
  const changed = new Set();
  function bind(g, H, lesions) {
    if (source !== g) {
      mesh.geometry.dispose();
      const dst = mesh.geometry = new T.BufferGeometry();
      for (const k of ['position','normal','uv','aFA']) dst.setAttribute(k, g.attributes[k]);
      source = g; positions = H.P;
      dst.setIndex(new T.BufferAttribute(new Uint32Array(g.index.count), 1).setUsage(T.DynamicDrawUsage));
      seen = new Uint32Array(g.index.count / 3);
    }
    idx = g.index.array.subarray(0,g.drawRange.count);
    blocks.length = 0;
    for (let i = 0; i < idx.length; i += 144) {
      const end = Math.min(i + 144,idx.length);
      let x=Infinity, y=x, z=x, X=-x, Y=X, Z=X;
      for (let j=i;j<end;j++) {
        const k=idx[j]*3, a=positions[k], b=positions[k+1], c=positions[k+2];
        x=Math.min(x,a); y=Math.min(y,b); z=Math.min(z,c);
        X=Math.max(X,a); Y=Math.max(Y,b); Z=Math.max(Z,c);
      }
      blocks.push({i,end,x,y,z,X,Y,Z});
    }
    list = lesions.list; regions = []; initial = true; changed.clear();
    lesions.surfaceChanged = id => changed.add(id);
  }
  function region(l) {
    // Laço apenas no primeiro toque em cada poro. A caixa cobre a área de influência do shader.
    const result = [], r = l.R * 3.4 + .025, p = l.p, a = positions;
    for (const b of blocks) {
      if (b.x>p.x+r || b.X<p.x-r || b.y>p.y+r || b.Y<p.y-r || b.z>p.z+r || b.Z<p.z-r) continue;
      for (let i = b.i; i < b.end; i += 3) {
        const u = idx[i]*3, v = idx[i+1]*3, w = idx[i+2]*3;
        if (Math.min(a[u],a[v],a[w]) > p.x+r || Math.max(a[u],a[v],a[w]) < p.x-r ||
            Math.min(a[u+1],a[v+1],a[w+1]) > p.y+r || Math.max(a[u+1],a[v+1],a[w+1]) < p.y-r ||
            Math.min(a[u+2],a[v+2],a[w+2]) > p.z+r || Math.max(a[u+2],a[v+2],a[w+2]) < p.z-r) continue;
        result.push(i);
      }
    }
    return result;
  }
  function update(renderer) {
    if (!source || (!initial && !changed.size)) return;
    const dst = mesh.geometry, index = dst.index, out = index.array;
    let n = 0;
    if (initial) { out.set(idx); n = idx.length; }
    else {
      stamp++;
      for (const id of changed) for (const i of (regions[id] ||= region(list[id]))) {
        if (seen[i/3] === stamp) continue;
        seen[i/3] = stamp;
        out[n++]=idx[i]; out[n++]=idx[i+1]; out[n++]=idx[i+2];
      }
    }
    changed.clear();
    if (!n) return;
    dst.setDrawRange(0,n); index.clearUpdateRanges(); index.addUpdateRange(0,n); index.needsUpdate = true;
    const prev = renderer.getRenderTarget(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = initial; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.render(scene,camera);
    renderer.setRenderTarget(prev); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
    initial = false;
  }
  return { bind, update, uniforms: {
    skinRGB: {value:rt.textures[0]}, skinN: {value:rt.textures[1]}, skinP: {value:rt.textures[2]},
    skinFill: {value:studioMap(sh,lights)}
  } };
}

// Iluminação fixa em coordenadas octaédricas. A luz principal, a sombra,
// a lanterna e o reflexo especular ainda respondem à câmera e ao toque.
function studioMap(sh, lights) {
  const size=96, rgb = new Uint8Array(size*size*4);
  const env=new T.SphericalHarmonics3().set(sh.value), n=new T.Vector3(), c=new T.Vector3();
  const lamps = [lights.f,lights.r].map(l=>({
    dir:l.position.clone().normalize(), col:l.color.clone().multiplyScalar(l.intensity)
  }));
  function diffuse(d,w) {
    const a = Math.max(0,Math.min(1,(d+w)/(1+w)));
    return a*(.75+.25*a*(3-2*a));
  }
  for (let y=0, i=0; y<size; y++) for (let x=0; x<size; x++) {
    const a=x*2/(size-1)-1, b=y*2/(size-1)-1, z=1-Math.abs(a)-Math.abs(b);
    if (z<0) n.set((1-Math.abs(b))*Math.sign(a),(1-Math.abs(a))*Math.sign(b),z);
    else n.set(a,b,z);
    n.normalize(); env.getIrradianceAt(n,c).max(zero).multiplyScalar(.56);
    for (const l of lamps) {
      const d=n.dot(l.dir);
      c.x+=l.col.r*diffuse(d,.34); c.y+=l.col.g*diffuse(d,.13); c.z+=l.col.b*diffuse(d,.07);
    }
    rgb[i++]=Math.min(255,Math.round(c.x*32));
    rgb[i++]=Math.min(255,Math.round(c.y*32));
    rgb[i++]=Math.min(255,Math.round(c.z*32)); rgb[i++]=255;
  }
  const t=new T.DataTexture(rgb,size,size);
  t.minFilter=t.magFilter=T.LinearFilter; t.needsUpdate=true;
  return t;
}
const zero = new T.Vector3();

// Composição em espaço de câmera. A textura de relevo guarda a diferença
// relativa à normal de repouso, para acompanhar a rotação e a expressão.
export function cachedSkin(U, cache, vertex, common, color, nz, dry) {
  const m = new T.MeshLambertMaterial();
  const section = (a,b) => {
    const i = color.indexOf(a), j = color.indexOf(b,i+1);
    if (i < 0 || j < 0) throw Error('Trecho de superfície ausente: ' + a);
    return color.slice(i,j);
  };
  const body = `
    float face=clamp(vFA.x,0.,1.);
    vec4 rgb=texture2D(skinRGB,vSU), dn=texture2D(skinN,vSU), props=texture2D(skinP,vSU);
    float valid=smoothstep(.82,1.,rgb.a)*smoothstep(.90,1.,face);
    vec3 base=mix(mix(uTone,texture2D(uSkin,vSU).rgb,smoothstep(.35,.95,face)),rgb.rgb*rgb.rgb,valid);
    vec3 lg=(dn.xyz-.5)*(valid/.49);
    float headM=props.y,plug=headM,bl=props.z, red=0.,pz=.5,lipm=0.;
    ${section('// pressão da ferramenta','base=mix(base,headC')}
    ${section('// pastas e líquidos','// couro cabeludo')}
    ${section('// couro cabeludo','diffuseColor.rgb=base;')}
    float water=wt.r;
    diffuseColor.rgb=base;
  `;
  const shaderBody = dry ? body.replace('uPaintOn>.5','false').replace('uArOn>.01','false') : body;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, cache.uniforms, {uNz:nz});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n'+vertex)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 defP=position; deform(defP,objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed=defP;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n'+common+`
        uniform float uPaintOn;
        uniform sampler2D skinRGB,skinN,skinP;
        uniform sampler2D skinFill;`)
      .replace('#include <color_fragment>',shaderBody)
      .replace('#include <normal_fragment_maps>',`
        normal=normalize(normal+normalMatrix*(lg*(1.-op*.88)+fG*foam*smoothstep(.004,.06,th)));
        if(th>.001) normal=bump(normal,pH,1.);
      `)
      .replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '')
      .replace('#include <aomap_fragment>', '')
      .replace('#include <lights_fragment_begin>',`
        vec3 N=normal, V=normalize(vViewPosition);
        float ao=mix(1.,vFA.y,.9)*mix(1.,props.w,valid);
        float film=clamp(mix(.1,props.x*2.*uMoist+headM*.5,valid)+water+smoothstep(.04,.35,blood)+smear+gel*cov,0.,1.);
        film*=1.-op*(1.-gel)*mix(.72,.97,clay);
        float rough=clamp(mix(dn.w-water*.16,.52,op),.13,.82);
        gSSS=(1.-op*.45)*(1.-hb); gSoftN=normalize(mix(N,normalize(vNormal),.32));
        float sh=1.;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        if(receiveShadow) sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
        #endif
        vec3 L=directionalLights[0].direction, light=directionalLights[0].color*sssShadow(mix(sh,1.,.26));
        vec3 wn=inverseTransformDirection(N,viewMatrix);
        vec2 oct=wn.xy/dot(abs(wn),vec3(1.));
        if(wn.z<0.) oct=(1.-abs(oct.yx))*sign(oct.xy);
        vec3 dif=sssIrr(N,L,light)+texture2D(skinFill,oct*(47.5/96.)+.5).rgb*(255./32.);
        #if NUM_SPOT_LIGHTS > 0
        if(spotLights[0].color.g>0.) {
          vec3 d=spotLights[0].position+vViewPosition; float len=length(d); d/=len;
          float att=getSpotAttenuation(spotLights[0].coneCos,spotLights[0].penumbraCos,dot(d,spotLights[0].direction))*getDistanceAttenuation(len,spotLights[0].distance,spotLights[0].decay);
          dif+=spotLights[0].color*att*max(0.,dot(N,d));
        }
        #endif
        float nh=max(dot(N,normalize(V+L)),0.);
        float spec=.026*pow(nh,2./(rough*rough))+.17*film*pow(nh,mix(64.,216.,clamp(water+headM,0.,1.)));
        reflectedLight.directDiffuse=base*dif*.31831*ao+light*spec*ao;
      `);
    m.userData.s=s;
  };
  m.customProgramCacheKey = () => dry ? 'pele-uv-seca' : 'pele-uv';
  return m;
}
