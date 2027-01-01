/* The botanical world. x = left/right, d = distance ahead (world -z), y = up. */
const HEROES = {
  // id: [angle from straight ahead (degrees), distance, height, radius]
  about: [-17, 7.6, 2.5, 1.0],
  skills: [19, 8.2, 1.55, 1.1],
  projects: [-33, 10, 1.6, 1.2],
  ml: [31, 9.4, 0.8, 1.5],
  achievements: [-68, 10, 2.1, 1.0],
  training: [46, 11, 1.15, 1.9],
  design: [-5, 15, 1.8, 1.0],
  gallery: [69, 8.6, 1.9, 1.2],
  contact: [-50, 10.2, 1.05, 1.7],
};

const Scene = (() => {
  const V = THREE.Vector3,
    cv = document.getElementById('scene');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  const world = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(55, 1, 0.2, 400);
  let seed = 7;
  const R = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647),
    pick = (a) => a[Math.floor(R(0, a.length))];
  const path = (d) => 0.7 * Math.sin(d * 0.14);
  const { U, NOISE, WIND, LIT, heightAt } = FX,
    uTime = U.uTime;
  const mat = FX.material;

  /* ---------- painted surface textures ---------- */
  function canvasTex(w, h, paint, repeat) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    if (repeat) {
      t.wrapS = THREE.RepeatWrapping;
      if (w === h) t.wrapT = THREE.RepeatWrapping;
    }
    return t;
  }
  const dot = (g, x, y, rx, ry, a, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, 6.2832);
    g.fill();
  };

  /* ---------- golden hour sky, sun and distant tree lines ---------- */
  world.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(200, 48, 32),
      mat(
        `varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        `uniform vec3 uSunSky; uniform float uTime; varying vec3 vP; ${NOISE}
      void main(){
        vec3 d=normalize(vP); float y=max(d.y,0.);
        vec3 c=mix(vec3(1.,.77,.55),vec3(.99,.80,.74),smoothstep(0.,.12,y));
        c=mix(c,vec3(.78,.77,.89),smoothstep(.10,.30,y)); c=mix(c,vec3(.55,.69,.91),smoothstep(.28,.75,y));
        float az=atan(d.x,-d.z);
        vec2 cp=vec2(az*3.2+uTime*.006,y*22.);
        float cl=smoothstep(.46,.82,fbm(cp+fbm(cp*1.7)*.8))*smoothstep(.02,.07,y)*(1.-smoothstep(.15,.32,y));
        c=mix(c,vec3(1.,.67,.60),cl*.7);
        c=pow(c,vec3(2.2));
        float s=max(dot(d,uSunSky),0.);
        c+=vec3(1.,.52,.18)*(pow(s,14.)*.18+pow(s,140.)*.55)+vec3(9.,6.8,4.2)*smoothstep(.99925,.99965,s);
        gl_FragColor=vec4(c,1.);
      }`,
        {},
        { params: { side: THREE.BackSide, depthWrite: false } },
      ),
    ),
  );

  function ring(radius, height, y, color, bumps) {
    const t = canvasTex(
      2048,
      128,
      (g, w, h) => {
        g.fillStyle = color;
        for (let x = 0; x <= w; x += 5) {
          const top =
            h * 0.62 -
            Math.sin((x / w) * 6.2832 * 3) * h * 0.12 -
            Math.sin((x / w) * 6.2832 * 7 + 1) * h * 0.07;
          g.fillRect(x, top, 6, h - top);
          if (R() < bumps)
            for (let i = 0; i < 6; i++) dot(g, x + R(-14, 14), top - R(-4, 18), R(6, 15), R(6, 13), 0, color);
        }
      },
      true,
    );
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, height, 96, 1, true),
      mat(
        `varying vec2 vUv; varying vec3 vW; void main(){vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`,
        `uniform sampler2D map; uniform vec3 uSunSky; varying vec2 vUv; varying vec3 vW;
        void main(){vec4 t=texture2D(map,vec2(vUv.x*3.,vUv.y)); float s=pow(max(dot(normalize(vW-cameraPosition),uSunSky),0.),6.);
          gl_FragColor=vec4(mix(pow(t.rgb,vec3(2.2)),vec3(1.25,.80,.42),s*.55),t.a);}`,
        { map: { value: t } },
        { params: { transparent: true, side: THREE.BackSide, depthWrite: false } },
      ),
    );
    t.wrapS = THREE.RepeatWrapping;
    m.position.y = y;
    world.add(m);
    return m;
  }
  ring(130, 13, 4.6, '#c3a9b0', 0.12).renderOrder = -3;
  ring(105, 10, 3.4, '#ad9a94', 0.22).renderOrder = -2;

  /* ---------- terrain: eroded ground with soil, grass and contact shade ---------- */
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = 1024;
  const aoTex = new THREE.CanvasTexture(aoCanvas);
  U.uAO.value = aoTex; /* filled once the plants are placed */
  const groundVS = `attribute float erosion; varying vec3 vW; varying vec3 vN; varying float vE;
    void main(){vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; vE=erosion; gl_Position=projectionMatrix*viewMatrix*w;}`;
  world.add(
    new THREE.Mesh(
      FX.terrain(),
      mat(
        groundVS,
        `uniform float uTime; varying vec3 vW; varying vec3 vN; varying float vE; ${NOISE} ${LIT}
     void main(){
       vec2 p=vW.xz; float n=fbm(p*1.3), m=fbm(p*.23+7.), fine=vnoise(p*14.);
       vec3 grass=mix(vec3(.13,.24,.055),vec3(.34,.42,.11),smoothstep(.25,.75,n));
       grass=mix(grass,vec3(.50,.44,.16),smoothstep(.55,.8,m)*.6);
       vec3 soil=mix(vec3(.30,.19,.10),vec3(.48,.34,.20),fine);
       float bare=max(smoothstep(.60,.72,fbm(p*.8+21.)),smoothstep(.15,.7,vE)*.8);
       vec3 albedo=pow(mix(grass,soil,bare)*(.82+.36*fine),vec3(2.2));
       float e=.09; vec2 g=vec2(fbm((p+vec2(e,0.))*5.)-fbm(p*5.),fbm((p+vec2(0.,e))*5.)-fbm(p*5.))/e;
       vec3 N=normalize(normalize(vN)+vec3(-g.x,0.,-g.y)*.09);                 /* fine bumps */
       vec2 uv=vec2((vW.x+24.)/48.,(-vW.z+10.)/64.);
       float ao=1.; if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) ao=1.-texture2D(uAO,vec2(uv.x,1.-uv.y)).r*.72;
       float sh=shadowAt(vW,N);
       gl_FragColor=vec4(haze(pbr(albedo,N,vW,.92,0.,ao,sh)+pondLight(albedo,vW,N,sh,uTime),vW),1.);}`,
        {},
        { cast: true },
      ),
    ),
  );

  /* any other solid surface: painted texture + noise wear, moss and roughness changes */
  const surfVS = `varying vec2 vUv; varying vec3 vW; varying vec3 vN;
    void main(){vUv=uv; vec4 p=vec4(position,1.); vec3 nn=normal;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p; nn=mat3(instanceMatrix)*nn;
      #endif
      vec4 w=modelMatrix*p; vW=w.xyz; vN=nn; gl_Position=projectionMatrix*viewMatrix*w;}`;
  function surface(map, tint, rough = 0.85, mossy = 0) {
    return mat(
      surfVS,
      `uniform sampler2D map; uniform vec3 tint; uniform float uRough,uMoss,uTime; varying vec2 vUv; varying vec3 vW; varying vec3 vN; ${NOISE} ${LIT}
     void main(){
       vec3 q=vW*9.; float n=fbm(q.xz+q.y), pit=smoothstep(.62,.80,vnoise(vW.xz*38.)), stain=fbm(vW.xz*2.6+3.);
       vec3 c=texture2D(map,vUv).rgb*tint*(.80+.42*n)*(1.-pit*.28)*(1.-smoothstep(.55,.8,stain)*.22);
       float moss=smoothstep(.52,.70,fbm(vW.xz*4.7+9.))*uMoss; c=mix(c,vec3(.30,.36,.10),moss);
       float e=.02; vec2 g=vec2(fbm((vW.xz+vec2(e,0.))*14.)-fbm(vW.xz*14.),fbm((vW.xz+vec2(0.,e))*14.)-fbm(vW.xz*14.))/e;
       vec3 N=normalize(normalize(vN)+vec3(-g.x,0.,-g.y)*.035);
       float sh=shadowAt(vW,N); vec3 a=pow(c,vec3(2.2));
       gl_FragColor=vec4(haze(pbr(a,N,vW,clamp(uRough+(n-.5)*.4+moss*.2,.25,1.),0.,1.,sh)+pondLight(a,vW,N,sh,uTime),vW),1.);}`,
      {
        map: { value: map },
        tint: { value: new THREE.Color(tint) },
        uRough: { value: rough },
        uMoss: { value: mossy },
      },
      { cast: true },
    );
  }
  const noise = (base, n, spread, sz) =>
    canvasTex(
      512,
      512,
      (g, w, h) => {
        g.fillStyle = base;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < n; i++) dot(g, R(0, w), R(0, h), R(1, sz), R(1, sz * 0.6), R(0, 3), spread());
      },
      true,
    );
  const soilT = noise('#6f5640', 7000, () => `hsl(${R(18, 36)},${R(25, 45)}%,${R(18, 52)}%)`, 5);
  const stoneT = noise('#c9bba8', 2600, () => `hsla(${R(20, 45)},${R(8, 25)}%,${R(40, 90)}%,.5)`, 9);
  const mossT = noise('#6d7a24', 8000, () => `hsl(${R(48, 86)},${R(45, 70)}%,${R(18, 48)}%)`, 4);
  {
    const pos = [],
      uv = [],
      idx = [];
    let n = 0;
    for (let d = -8; d <= 60; d += 0.5, n++) {
      for (const o of [-1.15, 0, 1.15]) {
        const x = path(d) + o;
        pos.push(x, heightAt(x, d) + 0.014, -d);
      }
      uv.push(0, d / 2.3, 0.5, d / 2.3, 1, d / 2.3);
      if (n)
        for (const c of [0, 1]) {
          const a = 3 * n - 3 + c;
          idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    world.add(new THREE.Mesh(g, surface(soilT, '#ffe9cf', 0.95)));
  }
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    UP = new V(0, 1, 0);
  function scatter(geo, material, list) {
    const m = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(([x, y, z, sx, sy, sz, a], i) =>
      m.setMatrixAt(
        i,
        M.compose(new V(x, y + heightAt(x, -z), z), Q.setFromAxisAngle(UP, a), new V(sx, sy, sz)),
      ),
    );
    m.frustumCulled = false;
    world.add(m);
    return m;
  }
  /* noise-displaced shapes: no two stones share an outline */
  function lumpy(geo, amount, freq) {
    const a = geo.attributes.position,
      p = new V();
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i);
      const k =
        Math.sin(p.x * freq + p.z * freq * 1.7) * Math.sin(p.z * freq * 0.8 - p.y * freq * 1.3) +
        Math.sin((p.x - p.z) * freq * 2.3) * 0.5;
      p.multiplyScalar(1 + k * amount);
      a.setXYZ(i, p.x, p.y, p.z);
    }
    geo.computeVertexNormals();
    return geo;
  }
  {
    const spots = [];
    for (let d = -4; d < 48; d += 0.62) {
      const two = R() < 0.65;
      for (const o of two ? [-0.44, 0.44] : [0])
        spots.push([
          path(d) + o + R(-0.07, 0.07),
          d + R(-0.08, 0.08),
          two ? R(0.36, 0.44) : R(0.62, 0.74),
          R(0.24, 0.29),
        ]);
    }
    for (let v = 0; v < 4; v++) {
      const s = new THREE.Shape();
      const k = 11;
      for (let i = 0; i < k; i++) {
        const a = (i / k) * 6.283,
          r = R(0.78, 1.08);
        s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.06,
        bevelEnabled: true,
        bevelSize: 0.08,
        bevelThickness: 0.045,
        bevelSegments: 3,
      });
      geo.rotateX(-Math.PI / 2);
      const list = spots
        .filter((_, i) => i % 4 === v)
        .map(([x, d, rx, rz]) => [x, 0.018, -d, rx, 0.7, rz, R(-0.3, 0.3)]);
      scatter(geo, surface(stoneT, ['#d9c6b0', '#cbb7a2', '#c2b2a4', '#d4bb9e'][v], 0.7, 0.55), list);
      scatter(
        geo,
        surface(mossT, '#7d7048', 0.95),
        list.map(([x, y, z, sx, sy, sz, a]) => [x, 0.008, z, sx * 1.16, 0.12, sz * 1.22, a]),
      );
    }
  }
  {
    const list = [];
    for (let d = -5; d < 46; d += 0.46)
      for (const s of [-1, 1])
        if (R() < 0.8)
          list.push([
            path(d) + s * R(1.14, 1.38),
            0,
            -d,
            R(0.18, 0.34),
            R(0.11, 0.22),
            R(0.2, 0.36),
            R(0, 6),
          ]);
    scatter(lumpy(new THREE.SphereGeometry(1, 16, 11), 0.13, 5), surface(mossT, '#f4e6a8', 0.95), list);
  }
  {
    const rock = lumpy(new THREE.IcosahedronGeometry(1, 2), 0.22, 3.3),
      list = [];
    for (let i = 0; i < 420; i++) {
      const d = R(-4, 30),
        s = R() < 0.5 ? -1 : 1,
        r = R(0.025, 0.09) * (R() < 0.06 ? 2.6 : 1);
      list.push([
        path(d) + s * (R() < 0.55 ? R(0.9, 1.6) : R(1.6, 9)),
        r * 0.3,
        -d,
        r * R(1, 1.6),
        r * 0.7,
        r,
        R(0, 6),
      ]);
    }
    scatter(rock, surface(stoneT, '#d8c6ae', 0.75, 0.7), list);
    const leaf = new THREE.CircleGeometry(1, 7);
    leaf.scale(1, 0.55, 1);
    leaf.rotateX(-Math.PI / 2);
    const fallen = [];
    for (let i = 0; i < 700; i++) {
      const d = R(-3, 22);
      fallen.push([path(d) + R(-1.5, 1.5), R(0.075, 0.095), -d, R(0.03, 0.06), 1, R(0.03, 0.06), R(0, 6)]);
    }
    scatter(leaf, surface(mossT, '#ffc56a', 0.6), fallen);
  }

  /* ---------- plants: 3D models, repeated many times, swaying in the breeze ---------- */
  const plantVS = `attribute vec3 color; attribute float flut; uniform float uTime; varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vY; varying float vF;
    ${NOISE} ${WIND}
    void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vec3 base=instanceMatrix[3].xyz; float s=length(instanceMatrix[1].xyz);
      float ph=fract(sin(dot(base.xz,vec2(12.9898,78.233)))*43758.5453)*6.283, sp=.85+.35*fract(ph*3.7), k=position.y*position.y;
      float gu=gust(base.xz,uTime);
      float bend=(sin(uTime*sp+ph-base.x*.35+base.z*.3)*.040+sin(uTime*sp*2.3+ph*2.)*.014+(gu-.9)*.055)*k*s*min(1.3,.55+s*.3);
      w.x+=bend; w.z+=bend*.4;
      w.y+=sin(uTime*3.1+ph+position.x*23.+position.z*19.)*.007*s*flut*gu;
      w.x+=cos(uTime*2.4+ph+position.y*31.)*.004*s*flut*gu;
      vC=color; vF=flut; vY=position.y; vN=mat3(instanceMatrix)*normal; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const plantFS = `uniform float uGlow,uTime; varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vY; varying float vF;
    ${NOISE} ${LIT}
    void main(){ if(distance(vW,cameraPosition)<1.1) discard;
      vec3 N=normalize(vN+vec3(0.,1e-5,0.))*(gl_FrontFacing?1.:-1.);
      /* veins, blemishes and uneven colour */
      vec2 q=vW.xz*26.+vW.y*31.; float n=vnoise(q), spot=smoothstep(.76,.86,vnoise(q*2.7+5.));
      vec3 c=vC*(.86+.28*n)*(1.-spot*.22);
      vec3 albedo=pow(max(c,vec3(0.)),vec3(2.2));     /* MSAA can push colours below zero at edges */
      float thin=smoothstep(0.,.25,vF);                                   /* petals and leaves let light through */
      float ao=mix(.34,1.,smoothstep(0.,.6,vY));                          /* darker deep inside the bed */
      float rough=mix(.82,.52,thin)+(n-.5)*.25;
      vec3 col=pbr(albedo,N,vW,rough,.20+thin*.55,ao,shadowAt(vW,N));
      col+=pondLight(albedo,vW,N,1.,uTime);
      col+=albedo*uGlow*.9+vec3(.16,.09,.02)*uGlow;                       /* emissive hover glow */
      gl_FragColor=vec4(haze(col,vW),1.); }`;
  const noGlow = { value: 0 },
    mats = new Map();
  const plantMat = (glow) => {
    if (!mats.has(glow))
      mats.set(
        glow,
        mat(plantVS, plantFS, { uGlow: glow }, { cast: true, params: { side: THREE.DoubleSide } }),
      );
    return mats.get(glow);
  };
  /* plants are collected first, then drawn in batches (split by direction so unseen ones are skipped) */
  const batches = new Map(),
    P = new V(),
    SC = new V(),
    E = new THREE.Euler(),
    QQ = new THREE.Quaternion();
  /* a sunflower planted in the beds always gets a neighbour, so none stands alone */
  function plant(name, variant, x, d, h, y = 0, glow = noGlow, spin, detail) {
    place(name, variant, x, d, h, y, glow, spin, detail);
    if (name === 'sunflower' && glow === noGlow) {
      const k = (0.42 * h) / Math.hypot(x, d);
      place(name, variant, x + d * k, d - x * k, h * 0.88, y, glow, undefined, detail);
    }
  }
  function place(name, variant, x, d, h, y, glow, spin, detail) {
    const q = detail ?? (Math.hypot(x, d) < 10.5 ? 1 : 0),
      sector = Math.floor((Math.atan2(x, d) + 3.15) / 0.7);
    const key = [name, variant, q, sector].join('|') + (glow === noGlow ? '' : '|' + glow.id);
    let b = batches.get(key);
    if (!b) batches.set(key, (b = { geo: Flora(name, variant, q), glow, list: [], foot: [] }));
    const turn = spin ?? Math.atan2(-x, d) + R(-0.6, 0.6);
    y += heightAt(x, d);
    if (name !== 'tree') b.foot.push([x, d, h * (name === 'bush' ? 0.5 : 0.3)]);
    else b.foot.push([x, d, h * 0.32]);
    b.list.push(
      new THREE.Matrix4().compose(P.set(x, y, -d), QQ.setFromEuler(E.set(0, turn, 0)), SC.set(h, h, h)),
    );
  }
  function flush() {
    batches.forEach(({ geo, glow, list }) => {
      const m = new THREE.InstancedMesh(geo, plantMat(glow), list.length);
      list.forEach((mm, i) => m.setMatrixAt(i, mm));
      m.computeBoundingSphere();
      m.boundingSphere.radius += 1;
      world.add(m);
    });
  }
  const variants = {
    sunflower: 1,
    dahlia: 4,
    hydrangea: 4,
    lotus: 2,
    gladiolus: 3,
    dandelion: 1,
    orchid: 2,
    screwpine: 1,
    tulip: 6,
    iris: 3,
    mum: 4,
    marigold: 3,
    bush: 3,
  };
  const any = (n) => Math.floor(R(0, variants[n])) % variants[n];

  /* section flowers */
  let pond = null;
  const hero = {};
  Object.entries(HEROES).forEach(([id, [deg, dist, h, r]], n) => {
    const a = (deg * Math.PI) / 180,
      x = Math.sin(a) * dist,
      d = Math.cos(a) * dist,
      glow = { value: 0, id: 'g' + n };
    hero[id] = { x, d, h, r, glow, a };
    const at = (name, variant, side, fwd, hh, y = 0, spin) =>
      plant(
        name,
        variant,
        x + Math.cos(a) * side + Math.sin(a) * fwd,
        d - Math.sin(a) * side + Math.cos(a) * fwd,
        hh,
        y,
        glow,
        spin ?? -a + R(-0.35, 0.35),
        1,
      );
    const many = (name, variant, count, spread, lo, hi) => {
      for (let i = 0; i < count; i++)
        at(
          name,
          typeof variant === 'function' ? variant(i) : variant,
          (i / (count - 1) - 0.5) * spread * 2 + R(-0.1, 0.1),
          i % 2 ? R(0.3, 0.6) : R(-0.25, 0.15),
          R(lo, hi) * h,
        );
    };
    /* small flowers around the foot, kept under half height so the named bloom stays clear */
    if (id !== 'ml')
      for (let i = 0; i < 9; i++) {
        const k = i % 2 ? 'mum' : 'marigold';
        at(k, any(k), R(-r - 0.3, r + 0.3), R(-0.5, 0.8), h * R(0.34, 0.48));
      }
    if (id === 'about') {
      many('sunflower', 0, 7, 1.0, 0.66, 0.88);
      at('sunflower', 0, 0, -0.2, h);
    }
    if (id === 'skills') {
      many('dahlia', (i) => i % 4, 6, 1.0, 0.6, 0.82);
      at('dahlia', 0, 0, -0.25, h * 0.95);
      at('dahlia', 2, -0.55, -0.4, h * 0.7);
      at('dahlia', 1, 0.6, -0.35, h * 0.68);
    }
    if (id === 'projects') {
      many('hydrangea', (i) => [0, 1, 0, 2, 3][i], 5, 1.2, 0.66, 0.82);
      at('hydrangea', 0, 0, -0.25, h);
    }
    if (id === 'achievements') {
      many('gladiolus', 0, 9, 1.0, 0.66, 0.9);
      at('gladiolus', 0, 0, -0.25, h);
      at('gladiolus', 1, -0.5, -0.35, h * 0.8);
    }
    if (id === 'training')
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 7; i++)
          at('dandelion', 0, (i - 3) * 0.42 + R(-0.12, 0.12), row * 0.45 - 0.7, h * R(0.68, 1), 0, R(0, 6));
    if (id === 'design') {
      many('orchid', (i) => i % 2, 6, 1.0, 0.58, 0.8);
      at('orchid', 0, -0.1, -0.25, h * 0.95);
    }
    if (id === 'gallery') {
      at('screwpine', 0, -0.95, 0.45, h * 0.74);
      at('screwpine', 0, 0.95, 0.5, h * 0.7);
      at('screwpine', 0, 0, 0, h);
    }
    if (id === 'contact')
      for (let row = 0; row < 6; row++)
        for (let k = 0; k < 5; k++)
          at(
            'tulip',
            row,
            (row - 2.5) * 0.56 + R(-0.03, 0.03),
            k * 0.42 - 1.05,
            h * R(0.92, 1.08),
            0,
            R(0, 6),
          );
    if (id === 'ml') {
      const wy = heightAt(x, d) + 0.09;
      U.uPond.value.set(x, -d, 1.9, wy);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(1.9, 64),
        mat(
          `varying vec2 vU; varying vec3 vW; void main(){vU=uv-.5; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`,
          `uniform float uTime,uRefOn; uniform sampler2D tRef; uniform mat4 uRefM; varying vec2 vU; varying vec3 vW; ${NOISE} ${LIT}
          float wave(vec2 p){return vnoise(p*4.+uTime*.35)+.5*vnoise(p*9.-uTime*.5);}
          void main(){float r=length(vU)*2., e=.02; vec2 p=vW.xz;
            vec3 N=normalize(vec3(-(wave(p+vec2(e,0.))-wave(p))/e*.022,1.,-(wave(p+vec2(0.,e))-wave(p))/e*.022));
            vec3 V=normalize(cameraPosition-vW), Rf=reflect(-V,N);
            float F=.02+.98*pow(1.-clamp(dot(N,V),0.,1.),5.);                 /* Fresnel: clear from above, mirror at a low angle */
            float sh=shadowAt(vW,vec3(0.,1.,0.));
            /* what shows through: pebbled bed, bent by the ripples, lit by caustics */
            vec2 bp=p-V.xz/max(V.y,.25)*.28+N.xz*.35;
            float stone=smoothstep(.35,.75,vnoise(bp*7.)), grit=vnoise(bp*23.);
            vec3 bed=mix(vec3(.030,.040,.022),vec3(.165,.135,.070),stone)*(.75+.5*grit);
            float deep=1.-smoothstep(.35,1.,r);
            vec3 under=mix(bed,vec3(.008,.060,.055),.25+.45*deep);
            under+=vec3(.55,.62,.36)*caustic(bp,uTime)*(1.-.55*deep)*(.35+.65*sh);
            /* what bounces off: the flowers and sky mirrored in the surface */
            vec3 refl=mix(vec3(.45,.27,.17),vec3(.10,.19,.38),smoothstep(0.,.45,Rf.y));
            if(uRefOn>.5){ vec4 q=uRefM*vec4(vW,1.); vec4 m=texture2D(tRef,q.xy/q.w+N.xz*.045); refl=mix(refl,m.rgb,clamp(m.a,0.,1.)); }
            vec3 c=mix(under,refl,clamp(F*1.9+.10,0.,1.));
            c+=vec3(5.,3.4,1.7)*pow(max(dot(Rf,uSunSky),0.),260.)+vec3(2.,1.4,.8)*pow(max(dot(Rf,uSun),0.),180.)*sh;
            vec3 bank=pow(vec3(.33,.30,.20),vec3(2.2)); bank+=pondLight(bank,vW,N,sh,uTime);
            c=mix(c,bank,smoothstep(.88,1.,r));
            gl_FragColor=vec4(haze(c,vW),1.);}`,
          { tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 } },
        ),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(x, wy, -d);
      world.add(water);
      pond = water;
      const level = heightAt(x, d) + 0.11,
        float = (v, side, fwd, hh) => {
          const px = x + Math.cos(a) * side + Math.sin(a) * fwd,
            pd = d - Math.sin(a) * side + Math.cos(a) * fwd;
          at('lotus', v, side, fwd, hh, level - heightAt(px, pd));
        };
      float(0, 0, -0.1, h * 1.15);
      float(1, -0.95, 0.5, h);
      float(0, 1.0, 0.3, h * 0.95);
      float(1, 0.25, 1.15, h * 0.85);
      float(0, -0.55, -0.85, h * 0.75);
    }
  });

  /* 0 = open ground, 1 = keep it low (it would hide a section flower), 2 = the flower's own spot */
  const room = (x, d) => {
    let out = 0;
    for (const o of Object.values(hero)) {
      if (Math.hypot(x - o.x, d - o.d) < o.r + 0.35) return 2;
      const t = (x * o.x + d * o.d) / (o.x * o.x + o.d * o.d);
      if (t > 0.2 && t < 1 && Math.hypot(x - o.x * t, d - o.d * t) < 0.45 + o.r * t * 0.75) out = 1;
    }
    return out;
  };

  const clearOfHeroes = (x, d) =>
    Object.values(hero).every((o) => {
      const t = Math.max(0, Math.min(1.45, (x * o.x + d * o.d) / (o.x * o.x + o.d * o.d)));
      return Math.hypot(x - o.x * t, d - o.d * t) > o.r + 1.7;
    });
  /* tallest a plant may be here without hiding a named flower, from the home view or its close-up */
  const headroom = (x, d) => {
    let top = 9;
    for (const o of Object.values(hero)) {
      const len = Math.hypot(o.x, o.d),
        along = (x * o.x + d * o.d) / len,
        side = Math.abs(x * o.d - d * o.x) / len,
        t = along / len;
      if (t <= 0 || t >= 1 || side > 0.6 + o.r * Math.max(t, 0.7)) continue;
      const head = o.h * (o.h < 1 ? 0.1 : 0.3),
        D = Math.max(4, o.r * 3.4),
        u = 1 - (len - along) / D;
      top = Math.min(top, 2.3 + (head - 2.3) * t);
      if (u > 0) top = Math.min(top, Math.max(1.75, o.h * 0.45 + 1.35) * (1 - u) + head * u);
    }
    return Math.max(0.22, top * 0.85);
  };
  /* in front of a named flower, big heads are swapped for small ones as well as shortened */
  const bed = (kind, variant, x, d, want, detail) => {
    const cap = headroom(x, d);
    if (cap < 1 && (kind === 'hydrangea' || kind === 'dahlia' || kind === 'sunflower')) {
      kind = 'mum';
      variant %= variants.mum;
    }
    plant(kind, variant, x, d, Math.min(cap, want), 0, noGlow, undefined, detail);
  };
  /* orchard planting: straight rows beside the path, one kind of flower for a stretch */
  const rows = [
    [1.45, 0.42, ['marigold', 'mum']],
    [2.0, 0.6, ['tulip', 'marigold', 'mum']],
    [2.65, 0.75, ['tulip', 'iris', 'mum']],
    [3.4, 0.9, ['iris', 'dahlia', 'marigold']],
    [4.25, 1.0, ['dahlia', 'hydrangea', 'mum']],
    [5.2, 1.2, ['hydrangea', 'gladiolus', 'iris']],
    [6.25, 1.4, ['gladiolus', 'sunflower', 'dahlia']],
    [7.4, 1.25, ['hydrangea', 'iris', 'sunflower']],
  ];
  for (const s of [-1, 1])
    rows.forEach(([off, h, kinds]) => {
      let kind,
        variant,
        left = 0;
      for (let d = -7; d < 40; d += d > 20 ? 0.8 : 0.55) {
        if (left <= 0) {
          kind = pick(kinds);
          variant = any(kind);
          left = R(2.5, 5);
        }
        left -= 0.55;
        const x = path(d) + s * (off + R(-0.08, 0.08)),
          dd = d + R(-0.1, 0.1),
          space = room(x, dd);
        if (space === 2) {
          continue;
        }
        bed(kind, variant, x, dd, h * R(0.85, 1.12) * (kind === 'marigold' ? 0.75 : 1));
      }
    });
  /* flowers between the rows, as tall as their neighbours, so no soil shows through */
  for (const s of [-1, 1])
    for (const off of [1.75, 2.3, 3.0, 3.8, 4.7, 5.7, 6.8, 8.1, 8.9]) {
      const hh = Math.min(1.15, 0.38 + off * 0.13);
      let kind,
        variant,
        left = 0;
      for (let d = -7; d < 34; d += d > 18 ? 1.15 : 0.66) {
        if (left <= 0) {
          kind = pick(
            off < 4 ? ['marigold', 'mum', 'tulip', 'iris'] : ['mum', 'dahlia', 'hydrangea', 'iris'],
          );
          variant = any(kind);
          left = R(1.5, 3.5);
        }
        left -= 0.66;
        const x = path(d) + s * (off + R(-0.2, 0.2)),
          dd = d + R(-0.25, 0.25);
        if (room(x, dd) === 2) continue;
        bed(
          kind,
          variant,
          x,
          dd,
          hh * R(0.85, 1.1) * (kind === 'marigold' ? 0.8 : 1),
          Math.hypot(x, dd) < 6 ? 1 : 0,
        );
      }
    }
  /* the orchard: rows of fruit and blossom trees around the beds */
  for (const s of [-1, 1])
    [9.8, 14, 19, 25].forEach((off, row) => {
      for (let d = -12 + row * 1.7; d < 62; d += 5.2) {
        const x = path(d) + s * (off + R(-0.3, 0.3)),
          dd = d + R(-0.4, 0.4);
        if (!clearOfHeroes(x, dd)) continue;
        plant(
          'tree',
          row === 0 && R() < 0.3 ? 2 : R() < 0.75 ? 0 : 1,
          x,
          dd,
          R(2.9, 3.6),
          0,
          noGlow,
          R(0, 6),
          Math.hypot(x, dd) < 17 ? 1 : 0,
        );
      }
    });
  for (const d of [50, 58])
    for (let x = -9; x <= 9; x += 4.5)
      if (Math.abs(x) > 2)
        plant('tree', pick([0, 1, 2]), x + R(-0.5, 0.5), d + R(-1, 1), R(3, 3.8), 0, noGlow, R(0, 6), 0);
  /* wild grove on the eroded hills */
  for (let i = 0; i < 150; i++) {
    const s = R() < 0.5 ? -1 : 1,
      d = R(2, 74),
      x = path(d) + s * R(28, 48);
    plant('tree', R() < 0.25 ? 2 : R() < 0.5 ? 1 : 0, x, d, R(2.4, 3.6), 0, noGlow, R(0, 6), 0);
  }
  flush();
  /* ambient occlusion on the ground, painted from where every plant stands */
  {
    const g = aoCanvas.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 1024);
    batches.forEach(({ foot }) =>
      foot.forEach(([x, d, r]) => {
        const px = ((x + 24) / 48) * 1024,
          py = 1024 - ((d + 10) / 64) * 1024,
          rx = (r / 48) * 1024 * 1.5,
          ry = (r / 64) * 1024 * 1.5;
        if (px < -60 || px > 1084 || py < -60 || py > 1084) return;
        g.save();
        g.translate(px, py);
        g.scale(rx, ry);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, 'rgba(255,255,255,.55)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, 1, 0, 6.2832);
        g.fill();
        g.restore();
      }),
    );
    aoTex.needsUpdate = true;
  }

  /* ---------- grass blades ---------- */
  {
    const base = [];
    for (let i = 0; i < 6; i++) {
      const a = R(0, 6.28),
        o = R(0, 0.09),
        x = Math.cos(a) * o,
        z = Math.sin(a) * o,
        lean = R(-0.09, 0.09),
        h = R(0.6, 1);
      base.push(x - 0.016, 0, z, x + 0.016, 0, z, x + lean, h, z + R(-0.05, 0.05));
    }
    const n = 14000,
      P = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const d = R() < 0.7 ? R(-3, 18) : R(18, 36),
        s = R() < 0.5 ? -1 : 1;
      P.set([path(d) + s * R(1.2, 11), -d, R(0.12, 0.3), R(0, 6.28)], i * 4);
    }
    for (let i = 0; i < n; i++) P[i * 4 + 2] *= 1.05;
    const Y = new Float32Array(n);
    for (let i = 0; i < n; i++) Y[i] = heightAt(P[i * 4], -P[i * 4 + 1]);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(base, 3));
    g.setAttribute('iG', new THREE.InstancedBufferAttribute(P, 4));
    g.setAttribute('iY', new THREE.InstancedBufferAttribute(Y, 1));
    g.instanceCount = n;
    const m = new THREE.Mesh(
      g,
      mat(
        `attribute vec4 iG; attribute float iY; uniform float uTime; varying float vT; varying vec3 vW; ${NOISE} ${WIND}
        void main(){vec3 p=position*iG.z; vT=position.y; float gu=gust(iG.xy,uTime);
          p.x+=(sin(uTime*1.4+iG.w+iG.x*.6)*.035+(gu-.7)*.07)*position.y*position.y; p+=vec3(iG.x,iY,iG.y); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        `varying float vT; varying vec3 vW; ${NOISE} ${LIT}
        void main(){vec3 a=pow(mix(vec3(.19,.30,.08),vec3(.62,.68,.24),vT),vec3(2.2));
          vec3 N=normalize(vec3(0.,.8,.6)); gl_FragColor=vec4(haze(pbr(a,N,vW,.7,.8*vT,mix(.35,1.,vT),shadowAt(vW,N)),vW),1.);}`,
        {},
        { params: { side: THREE.DoubleSide } },
      ),
    );
    m.frustumCulled = false;
    world.add(m);
  }

  /* ---------- particles, mist, shadows and final image passes ---------- */
  FX.particles(world);
  const fxPost = FX.post(renderer);
  FX.shadows(renderer, world);

  /* ---------- camera ---------- */
  const LIMIT = Math.PI / 3;
  let yaw = 0,
    vel = 0,
    drag = null,
    focus = null,
    W = 1,
    H = 1,
    tween = null,
    last = 0;
  function homePose(y) {
    const pos = new V(Math.sin(y) * 1.7, 2.3, (1 - Math.cos(y)) * 1.3);
    return { pos, look: pos.clone().add(new V(Math.sin(y) * 6, 0, -Math.cos(y) * 6)), ox: 0, oy: H * 0.09 };
  }
  function focusPose(id) {
    const o = hero[id],
      t = new V(o.x, Math.max(0.75, o.h * 0.56), -o.d),
      dir = new V(o.x, 0, -o.d).normalize();
    const D = Math.max(4, o.r * (id === 'contact' ? 2.6 : 3.4)) * (W < 900 ? 1.35 : 1);
    const pos = new V(o.x, id === 'contact' ? 2.5 : Math.max(1.75, o.h * 0.45 + 1.35), -o.d).addScaledVector(
      dir,
      -D,
    );
    return { pos, look: t, ox: W > 900 ? 205 : 0, oy: W > 900 ? 0 : H * 0.22 };
  }
  const cur = { pos: new V(0, 2.3, 0), look: new V(0, 2.3, -6), ox: 0, oy: 0 };
  function apply() {
    camera.userData.focus = cur.pos.distanceTo(cur.look);
    camera.position.copy(cur.pos);
    camera.lookAt(cur.look);
    camera.setViewOffset(W, H, cur.ox, cur.oy, W, H);
  }
  function size() {
    W = innerWidth;
    H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.35));
    renderer.setSize(W, H, false);
    fxPost.size(W, H);
    camera.aspect = W / H;
    camera.fov = W / H < 1 ? 70 : 55;
    if (focus) Object.assign(cur, focusPose(focus));
    tween = null;
  }
  function go(id) {
    focus = id;
    vel = 0;
    drag = null;
    if (!id) yaw = 0;
    document.body.classList.add('away'); /* hide the headline at once, before anything moves */
    const to = id ? focusPose(id) : homePose(0);
    tween = {
      from: { pos: cur.pos.clone(), look: cur.look.clone(), ox: cur.ox, oy: cur.oy },
      to,
      start: performance.now(),
      ms: still ? 1 : 2200,
    };
  }
  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (tween) {
      const k = Math.min(1, (now - tween.start) / tween.ms),
        e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
        { from, to } = tween;
      cur.pos.lerpVectors(from.pos, to.pos, e);
      cur.look.lerpVectors(from.look, to.look, e);
      cur.ox = from.ox + (to.ox - from.ox) * e;
      cur.oy = from.oy + (to.oy - from.oy) * e;
      if (k === 1) tween = null;
    } else if (!focus) {
      if (!drag) {
        yaw += vel * dt;
        vel *= Math.exp(-dt * 4.5);
      }
      if (Math.abs(yaw) > LIMIT) {
        yaw = Math.sign(yaw) * LIMIT;
        vel = 0;
      }
      const to = homePose(yaw),
        k = 1 - Math.exp(-dt * 11);
      cur.pos.lerp(to.pos, k);
      cur.look.lerp(to.look, k);
      cur.ox += (to.ox - cur.ox) * k;
      cur.oy += (to.oy - cur.oy) * k;
    }
    apply();
  }
  /* planar reflection: draw the garden again from below the water and project it onto the pond */
  const mirror = new THREE.PerspectiveCamera(),
    refRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  const frustum = new THREE.Frustum(),
    vp = new THREE.Matrix4(),
    bounds = new THREE.Sphere(new V(), 1.9),
    UPV = new V(0, 1, 0),
    was = new THREE.Color();
  function reflect() {
    if (!pond) return;
    const u = pond.material.uniforms,
      at = pond.position;
    camera.updateMatrixWorld();
    bounds.center.copy(at);
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (fxPost.level > 1 || camera.position.y <= at.y || !frustum.intersectsSphere(bounds)) {
      u.uRefOn.value = 0;
      return;
    }
    const flip = (v) => {
      v.y = 2 * at.y - v.y;
      return v;
    };
    mirror.position.copy(flip(camera.position.clone()));
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(UPV);
    mirror.lookAt(flip(new V(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)));
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    u.uRefM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix)
      .multiply(mirror.matrixWorldInverse);
    /* tilt the near plane onto the water so nothing underneath gets into the picture */
    const plane = new THREE.Plane(UPV.clone(), -at.y).applyMatrix4(mirror.matrixWorldInverse),
      c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const m = mirror.projectionMatrix.elements,
      q = new THREE.Vector4(
        (Math.sign(c.x) + m[8]) / m[0],
        (Math.sign(c.y) + m[9]) / m[5],
        -1,
        (1 + m[10]) / m[14],
      );
    c.multiplyScalar(2 / c.dot(q));
    m[2] = c.x;
    m[6] = c.y;
    m[10] = c.z + 1;
    m[14] = c.w;
    const w = Math.max(2, Math.round(W * 0.6)),
      h = Math.max(2, Math.round(H * 0.6));
    if (refRT.width !== w || refRT.height !== h) refRT.setSize(w, h);
    renderer.getClearColor(was);
    const alpha = renderer.getClearAlpha();
    pond.visible = false;
    u.tRef.value = null;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(refRT);
    renderer.clear();
    renderer.render(world, mirror);
    renderer.setRenderTarget(null);
    renderer.setClearColor(was, alpha);
    pond.visible = true;
    u.tRef.value = refRT.texture;
    u.uRefOn.value = 1;
  }
  /* true only when the camera has completely arrived back at the reset view */
  function atHome() {
    if (focus || tween || Math.abs(yaw) > 0.005) return false;
    const home = homePose(0);
    return (
      cur.pos.distanceTo(home.pos) < 0.02 &&
      cur.look.distanceTo(home.look) < 0.05 &&
      Math.abs(cur.ox - home.ox) < 1 &&
      Math.abs(cur.oy - home.oy) < 1
    );
  }
  function draw(t) {
    document.body.classList.toggle('away', !atHome());
    uTime.value = still ? 0 : t;
    /* full glow on hover; the flower whose panel is open keeps 30% of it */
    for (const id in hero)
      hero[id].glow.value += ((id === hot ? 1 : id === focus ? 0.3 : 0) - hero[id].glow.value) * 0.14;
    reflect();
    fxPost.render(world, camera);
  }
  const proj = new V();
  function toScreen(x, y, d) {
    proj.set(x, y + heightAt(x, d), -d);
    const depth = proj.clone().applyMatrix4(camera.matrixWorldInverse).z;
    proj.project(camera);
    return { x: ((proj.x + 1) / 2) * W, y: ((1 - proj.y) / 2) * H, depth: -depth };
  }
  /* point just above a section's flower */
  function anchor(id) {
    const o = hero[id];
    camera.updateMatrixWorld();
    const p = toScreen(o.x, o.h + 0.25, o.d);
    return { x: p.x, y: p.y, d: p.depth, visible: p.depth > 1.5 && p.x > 30 && p.x < W - 30 };
  }

  /* ---------- pointer: drag to look around, click a flower ---------- */
  let hot = null;
  function at(px, py) {
    let best = null,
      bd = 1e9;
    for (const id in hero) {
      const o = hero[id],
        top = toScreen(o.x, o.h + 0.15, o.d),
        bot = toScreen(o.x, 0, o.d);
      if (top.depth < 1.5) continue;
      const half = (o.r * H) / (2 * Math.tan((camera.fov * Math.PI) / 360)) / top.depth;
      if (px > top.x - half && px < top.x + half && py > top.y - 10 && py < bot.y + 10 && top.depth < bd) {
        best = id;
        bd = top.depth;
      }
    }
    return best;
  }
  const api = {
    size,
    go,
    step,
    draw,
    anchor,
    onPick() {},
    onHover() {},
    setHot(id) {
      hot = id;
    },
    get quality() {
      return fxPost.level;
    },
    ids: Object.keys(HEROES),
  };
  cv.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, last: e.clientX, t: performance.now(), moved: false };
    vel = 0;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
        drag.moved = true;
        cv.style.cursor = 'grabbing';
        api.onHover(null);
      }
      if (drag.moved && !focus) {
        const now = performance.now(),
          dy = -(e.clientX - drag.last) * (1.6 / W);
        yaw = Math.max(-LIMIT, Math.min(LIMIT, yaw + dy));
        vel = (dy / Math.max(0.016, (now - drag.t) / 1000)) * 0.7 + vel * 0.3;
        drag.last = e.clientX;
        drag.t = now;
      }
      return;
    }
    const id = focus ? null : at(e.clientX, e.clientY);
    cv.style.cursor = id ? 'pointer' : focus ? 'default' : 'grab';
    api.onHover(id);
  });
  const end = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    cv.style.cursor = 'grab';
    if (performance.now() - d.t > 90) vel = 0;
    if (!d.moved && e.type === 'pointerup') {
      const id = at(e.clientX, e.clientY);
      if (id) api.onPick(id);
    }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => {
    if (!drag) api.onHover(null);
  });
  Object.defineProperty(api, 'yaw', { get: () => (yaw * 180) / Math.PI });
  return api;
})();