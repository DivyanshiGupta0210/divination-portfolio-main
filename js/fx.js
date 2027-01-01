/* Rendering effects: terrain, lighting, shadows, haze, particles and the final image passes.
   No libraries beyond Three.js. All surface shaders work in linear light; post() converts. */
const FX = (() => {
  const V = THREE.Vector3;
  const Q = new URLSearchParams(location.search).get('q'); // ?q=low or ?q=high overrides auto quality
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seed = 99;
  const R = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ---------- value noise (JS) ---------- */
  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const vn = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (
      (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) +
      (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
    );
  };
  const fbm = (x, y) => {
    let s = 0,
      a = 0.5;
    for (let k = 0; k < 5; k++) {
      s += a * vn(x, y);
      x *= 2.03;
      y *= 2.03;
      a *= 0.5;
    }
    return s;
  };
  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const path = (d) => 0.7 * Math.sin(d * 0.14);

  /* ---------- terrain: noise displacement + droplet (hydraulic) erosion ---------- */
  const N = 200,
    X0 = -80,
    D0 = -30,
    SX = 160,
    SD = 140;
  const height = new Float32Array(N * N),
    wet = new Float32Array(N * N);
  const hill = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = X0 + (i / (N - 1)) * SX,
        d = D0 + (j / (N - 1)) * SD,
        side = Math.abs(x - path(d));
      const amp = Math.max(smooth(15, 48, side) * 6.5, smooth(56, 95, d) * 6);
      hill[j * N + i] = amp * Math.max(0, fbm(x * 0.07 + 3, d * 0.07) * 1.9 - 0.45);
    }
  (function erode(drops) {
    const at = (x, y) => {
      const i = x | 0,
        j = y | 0,
        u = x - i,
        v = y - j,
        k = j * N + i,
        a = hill[k],
        b = hill[k + 1],
        c = hill[k + N],
        e = hill[k + N + 1];
      return {
        k,
        u,
        v,
        h: (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v,
        gx: (b - a) * (1 - v) + (e - c) * v,
        gy: (c - a) * (1 - u) + (e - b) * u,
      };
    };
    const add = (p, q) => {
      hill[p.k] += q * (1 - p.u) * (1 - p.v);
      hill[p.k + 1] += q * p.u * (1 - p.v);
      hill[p.k + N] += q * (1 - p.u) * p.v;
      hill[p.k + N + 1] += q * p.u * p.v;
    };
    for (let n = 0; n < drops; n++) {
      let x = R(1, N - 2),
        y = R(1, N - 2),
        dx = 0,
        dy = 0,
        speed = 1,
        water = 1,
        load = 0;
      for (let s = 0; s < 40; s++) {
        const p = at(x, y);
        dx = dx * 0.1 - p.gx * 0.9;
        dy = dy * 0.1 - p.gy * 0.9;
        const L = Math.hypot(dx, dy);
        if (L < 1e-6) break;
        dx /= L;
        dy /= L;
        x += dx;
        y += dy;
        if (x < 1 || y < 1 || x >= N - 2 || y >= N - 2) break;
        const drop = at(x, y).h - p.h,
          cap = Math.max(-drop * speed * water * 3, 0.01);
        if (drop > 0 || load > cap) {
          const q = drop > 0 ? Math.min(drop, load) : (load - cap) * 0.3;
          load -= q;
          add(p, q);
        } else {
          const q = Math.min((cap - load) * 0.3, -drop);
          load += q;
          add(p, -q);
          wet[p.k] += q;
        }
        speed = Math.sqrt(Math.max(0, speed * speed - drop * 4));
        water *= 0.98;
      }
    }
  })(26000);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = X0 + (i / (N - 1)) * SX,
        d = D0 + (j / (N - 1)) * SD,
        side = Math.abs(x - path(d));
      const bumps = (fbm(x * 0.55, d * 0.55) - 0.47) * 0.22 * smooth(1.3, 2.6, side); // small noise displacement in the beds
      height[j * N + i] = Math.max(0, hill[j * N + i]) + bumps;
    }
  function heightAt(x, d) {
    const i = Math.max(0, Math.min(N - 1.001, ((x - X0) / SX) * (N - 1))),
      j = Math.max(0, Math.min(N - 1.001, ((d - D0) / SD) * (N - 1)));
    const a = i | 0,
      b = j | 0,
      u = i - a,
      v = j - b,
      k = b * N + a;
    return (
      (height[k] * (1 - u) + height[k + 1] * u) * (1 - v) +
      (height[k + N] * (1 - u) + height[k + N + 1] * u) * v
    );
  }
  function terrain() {
    const pos = new Float32Array(N * N * 3),
      er = new Float32Array(N * N),
      idx = [];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        pos.set([X0 + (i / (N - 1)) * SX, height[k], -(D0 + (j / (N - 1)) * SD)], k * 3);
        er[k] = Math.min(1, wet[k] * 2.5);
        if (i < N - 1 && j < N - 1) idx.push(k, k + 1, k + N, k + 1, k + N + 1, k + N);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('erosion', new THREE.BufferAttribute(er, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* ---------- shared uniforms and shader code ---------- */
  const U = {
    uPond: { value: new THREE.Vector4(1e4, 1e4, 0.01, 0) },
    uTime: { value: 0 },
    uSun: { value: new V(-0.66, 0.46, -0.42).normalize() },
    uSunSky: { value: new V(-0.07, 0.06, -1).normalize() },
    uShadow: { value: null },
    uShadowM: { value: new THREE.Matrix4() },
    uTexel: { value: 1 / 2048 },
    uAO: { value: null },
  };

  const NOISE = `
    float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float vnoise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5; for(int i=0;i<4;i++){v+=a*vnoise(p); p*=2.03; a*=.5;} return v;}`;

  /* travelling gusts, shared by plants, grass and particles */
  const WIND = `float gust(vec2 p,float t){return .45+1.1*vnoise(p*.11-vec2(t*.42,t*.17));}`;

  const LIT = `
    uniform vec4 uPond;   /* x, z, radius, water level */
    /* water caustics: the bright, shifting net that moving water throws */
    float causticCell(vec2 p,float t){
      vec2 i=floor(p), f=fract(p); float a=8., b=8.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y));
        vec2 o=.5+.42*sin(t+6.283*vec2(h21(i+g),h21(i+g+17.3))); float d=length(g+o-f);
        if(d<a){b=a; a=d;} else if(d<b) b=d; }
      return pow(1.-smoothstep(0.,.32,b-a),2.);
    }
    float caustic(vec2 p,float t){
      p+=vec2(sin(p.y*1.3+t*.7),cos(p.x*1.1-t*.6))*.22;
      return causticCell(p*3.1,t*1.3)*.75+causticCell(p*5.3+9.,-t*1.7)*.45;
    }
    /* sunlight bounced off the pond onto leaves, petals, stones and banks close to it */
    vec3 pondLight(vec3 albedo,vec3 w,vec3 N,float sh,float t){
      float d=distance(w.xz,uPond.xy); if(d>uPond.z*2.) return vec3(0.);
      float near=1.-smoothstep(uPond.z*.85,uPond.z*2.,d), low=1.-smoothstep(.1,.9,w.y-uPond.w);
      if(near*low<=0.) return vec3(0.);
      return (albedo*.85+.03)*vec3(2.2,1.75,1.05)*caustic(w.xz+w.y*vec2(.6,.4),t)*near*low*(1.-.35*max(N.y,0.))*(.55+.45*sh);
    }
    uniform vec3 uSun,uSunSky; uniform sampler2D uShadow,uAO; uniform mat4 uShadowM; uniform float uTexel;
    float shadowAt(vec3 w,vec3 N){
      vec4 s=uShadowM*vec4(w+N*.045,1.); vec3 c=s.xyz/s.w;
      if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.;
      float a=h21(gl_FragCoord.xy)*6.283, lit=0.; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
      for(int i=0;i<9;i++){float f=float(i); vec2 o=r*vec2(cos(f*2.39996),sin(f*2.39996))*sqrt((f+.5)/9.)*uTexel*3.6;
        lit+=step(c.z-.0016,texture2D(uShadow,c.xy+o).r);}
      return lit/9.;
    }
    /* PBR: GGX highlight + Fresnel, hemisphere sky/ground bounce (global illumination),
       ambient occlusion, and light passing through thin petals and leaves */
    vec3 pbr(vec3 albedo,vec3 N,vec3 w,float rough,float trans,float ao,float sh){
      if(!(dot(N,N)>.5)) N=vec3(0.,1.,0.);
      vec3 V=normalize(cameraPosition-w), L=uSun, H=normalize(V+L);
      float nl=max(dot(N,L),0.), nv=clamp(dot(N,V),.05,1.), nh=clamp(dot(N,H),0.,1.), vh=clamp(dot(V,H),0.,1.);
      float a=rough*rough, a2=a*a, den=nh*nh*(a2-1.)+1.;
      float D=a2/(3.14159*den*den), k=a*.5, G=(nl/(nl*(1.-k)+k))*(nv/(nv*(1.-k)+k)), F=.04+.96*pow(1.-vh,5.);
      vec3 sun=vec3(2.25,1.45,.70);
      vec3 c=albedo*(1.-F)*nl*sun*sh + sun*min(D*G*F/(4.*nv),2.)*sh;
      vec3 sky=mix(vec3(.46,.31,.17),vec3(.54,.62,.92),N.y*.5+.5);              /* sky light and warm bounce off the ground */
      sky+=vec3(.55,.30,.14)*pow(max(1.-abs(N.y),0.),2.)*.35;
      float fill=max(dot(N,normalize(vec3(.3,.45,1.))),0.);                      /* soft light bounced back from the camera side */
      c+=albedo*(sky*.80+vec3(.80,.66,.50)*fill*.52)*ao;
      c+=vec3(.55,.60,.80)*pow(max(1.-nv,0.),5.)*(1.-rough)*.22*ao;                       /* reflection of the sky */
      c+=albedo*sun*trans*(pow(max(dot(V,-L),0.),4.)*.9+max(dot(-N,L),0.)*.40)*(.3+.7*sh);
      return c;
    }
    /* height fog + aerial perspective: distance turns things pale blue, or gold towards the sun */
    vec3 haze(vec3 c,vec3 w){
      vec3 v=w-cameraPosition; float dist=length(v); v/=dist;
      float amt=1.-exp(-max(dist-9.,0.)*.0125*exp(-max(w.y-.3,0.)*.16));
      float s=pow(max(dot(v,uSunSky),0.),5.);
      vec3 air=mix(vec3(.55,.55,.70),vec3(1.20,.74,.36),s);
      c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),amt*.25);
      return mix(c,air,amt*.90);
    }`;

  /* materials share uniforms; cast:true gives a matching depth-only shader for the shadow pass */
  const casters = [];
  function material(vs, fs, extra = {}, opts = {}) {
    const uniforms = Object.assign({}, U, extra);
    const m = new THREE.ShaderMaterial(
      Object.assign({ uniforms, vertexShader: vs, fragmentShader: fs }, opts.params || {}),
    );
    if (opts.cast)
      m.userData.depth = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: vs,
        fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
        side: THREE.DoubleSide,
      });
    return m;
  }

  /* ---------- soft directional shadow map (computed once, from the sun) ---------- */
  function shadows(renderer, world) {
    const size = Q === 'low' ? 1024 : Math.min(4096, renderer.capabilities.maxTextureSize);
    const rt = new THREE.WebGLRenderTarget(size, size);
    rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    const cam = new THREE.OrthographicCamera(-30, 30, 30, -30, 1, 120),
      centre = new V(0, 0, -15);
    cam.position.copy(centre).addScaledVector(U.uSun.value, 60);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    const swapped = [],
      hidden = [];
    world.traverse((o) => {
      if (!o.isMesh && !o.isPoints) return;
      const d = o.material.userData.depth;
      if (d) {
        swapped.push([o, o.material]);
        o.material = d;
      } else if (o.visible) {
        hidden.push(o);
        o.visible = false;
      }
    });
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(world, cam);
    renderer.setRenderTarget(null);
    swapped.forEach(([o, m]) => (o.material = m));
    hidden.forEach((o) => (o.visible = true));
    U.uShadow.value = rt.depthTexture;
    U.uTexel.value = 1 / size;
    U.uShadowM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix)
      .multiply(cam.matrixWorldInverse);
  }

  /* ---------- particles (drifting petals, glowing pollen) and ground mist ---------- */
  function particles(world) {
    function cloud(n, size, fall, colors, glow, petal, box) {
      const P = new Float32Array(n * 3),
        S = new Float32Array(n),
        C = new Float32Array(n * 3),
        c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        P.set([R(-box, box), R(0, 4.2), -R(0, 26)], i * 3);
        S[i] = R(0, 1);
        c.set(colors[i % colors.length]);
        C.set([c.r, c.g, c.b], i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('seed', new THREE.BufferAttribute(S, 1));
      g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      const m = new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime },
        transparent: true,
        depthWrite: false,
        blending: petal ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: `attribute float seed; attribute vec3 color; uniform float uTime; varying vec3 vC; varying float vS; ${NOISE} ${WIND}
          void main(){vec3 p=position; float t=uTime, gu=gust(p.xz,t);
            p.y=mod(p.y-t*${fall.toFixed(3)}*(.6+seed),4.2); p.x=mod(p.x+t*(.12+.18*seed)*gu+sin(t*(.7+seed)+seed*40.)*.35+${box.toFixed(1)},${(2 * box).toFixed(1)})-${box.toFixed(1)};
            p.z+=cos(t*.6+seed*30.)*.3; vC=color; vS=seed; vec4 mv=viewMatrix*vec4(p,1.);
            gl_PointSize=clamp(${size.toFixed(1)}*(.6+seed*.8)/-mv.z,.8,4.); gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `uniform float uTime; varying vec3 vC; varying float vS;
          void main(){vec2 q=gl_PointCoord-.5; ${
            petal
              ? `float a=uTime*(1.+vS*2.)+vS*20.; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; q.y*=1.9+sin(a*1.7);
            float m=1.-smoothstep(.36,.46,length(q)); if(m<.02) discard; gl_FragColor=vec4(pow(vC,vec3(2.2))*1.25,m);`
              : `float m=exp(-dot(q,q)*22.)*(.45+.55*sin(uTime*(1.5+vS*2.)+vS*50.)); gl_FragColor=vec4(pow(vC,vec3(2.2))*${glow.toFixed(1)},max(m,0.));`
          }}`,
      });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      world.add(pts);
    }
    cloud(22, 14.4, 0.16, ['#ffd9e6', '#fff0f4', '#ffb3cc', '#fff2c4'], 1, true, 11);
    cloud(42, 7.2, 0.02, ['#ffe9a8', '#ffd27a', '#fff6d8'], 2.8, false, 13);
    [
      [19, 0.2],
      [27, 0.26],
      [37, 0.32],
      [50, 0.4],
    ].forEach(([d, a], i) => {
      const m = material(
        `varying vec2 vUv; varying vec3 vW; void main(){vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`,
        `uniform float uTime,uA; uniform vec3 uSunSky; varying vec2 vUv; varying vec3 vW; ${NOISE}
         void main(){float n=fbm(vec2(vW.x*.16+uTime*.05,vUv.y*2.4+vW.z)); float m=smoothstep(.32,.8,n)*smoothstep(0.,.35,vUv.y)*(1.-smoothstep(.35,1.,vUv.y));
           float s=pow(max(dot(normalize(vW-cameraPosition),uSunSky),0.),4.);
           gl_FragColor=vec4(mix(vec3(.74,.62,.66),vec3(1.5,1.0,.55),s),m*uA);}`,
        { uA: { value: a } },
        { params: { transparent: true, depthWrite: false } },
      );
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(90, 3.2), m);
      sheet.position.set(i % 2 ? 6 : -6, 1.1, -d);
      world.add(sheet);
    });
  }

  /* ---------- final image: ambient occlusion, light shafts, bloom, colour grade ---------- */
  function post(renderer) {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
      sc = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad.frustumCulled = false;
    sc.add(quad);
    const VS = `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`;
    const pass = (fs, u) =>
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: VS,
        fragmentShader: fs,
        depthTest: false,
        depthWrite: false,
      });
    const run = (m, to) => {
      quad.material = m;
      renderer.setRenderTarget(to);
      renderer.render(sc, cam);
    };
    const rt = (o = {}) =>
      new THREE.WebGLRenderTarget(2, 2, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o));
    const main = rt({ depthBuffer: true, samples: Q === 'low' ? 0 : 4 });
    main.depthTexture = new THREE.DepthTexture(2, 2, THREE.UnsignedIntType);
    const ao = rt(),
      aoB = rt(),
      rays = rt(),
      dofA = rt(),
      dof = rt(),
      b = [rt(), rt(), rt(), rt()];
    const aoM = pass(
      `uniform sampler2D tD; uniform mat4 uP,uPI; uniform vec2 uPx; varying vec2 vUv; ${NOISE}
      vec3 view(vec2 uv){vec4 p=uPI*vec4(vec3(uv,texture2D(tD,uv).r)*2.-1.,1.); return p.xyz/p.w;}
      void main(){ if(texture2D(tD,vUv).r>.99999){gl_FragColor=vec4(1.); return;}
        vec3 p=view(vUv); vec3 ax=view(vUv+vec2(uPx.x,0.))-p, ay=view(vUv+vec2(0.,uPx.y))-p; vec3 n=normalize(cross(ax,ay));
        float o=0., r0=h21(gl_FragCoord.xy)*6.283, rad=.34;
        for(int i=0;i<12;i++){float f=float(i), r=sqrt((f+.5)/12.)*rad; vec3 s=p+n*.04+vec3(cos(f*2.39996+r0),sin(f*2.39996+r0),0.)*r;
          vec4 c=uP*vec4(s,1.); vec3 q=view(c.xy/c.w*.5+.5); vec3 v=q-p; float L=length(v);
          o+=max(dot(n,v/max(L,1e-4))-.12,0.)*(1.-smoothstep(rad,rad*2.2,L));}
        float far=smoothstep(10.,26.,-p.z);
        gl_FragColor=vec4(vec3(mix(clamp(1.-o/12.*2.2,0.,1.),1.,far)),1.);}`,
      {
        tD: { value: main.depthTexture },
        uP: { value: new THREE.Matrix4() },
        uPI: { value: new THREE.Matrix4() },
        uPx: { value: new THREE.Vector2() },
      },
    );
    const blur = pass(
      `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){
      vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0702;
      gl_FragColor=vec4(c,1.);}`,
      { t: { value: null }, d: { value: new THREE.Vector2() } },
    );
    const bright = pass(
      `uniform sampler2D t; varying vec2 vUv; void main(){vec3 c=texture2D(t,vUv).rgb; float l=dot(c,vec3(.3,.55,.15));
      gl_FragColor=vec4(min(c*smoothstep(1.0,1.9,l),vec3(6.)),1.);}`,
      { t: { value: main.texture } },
    );
    const rayM = pass(
      `uniform sampler2D t,tD; uniform vec2 uS; uniform float uOn; varying vec2 vUv; ${NOISE}
      void main(){ vec2 step=(uS-vUv)/40.; vec2 p=vUv+step*h21(gl_FragCoord.xy); vec3 acc=vec3(0.); float w=1.;
        for(int i=0;i<40;i++){ p+=step; float open=step_(texture2D(tD,p).r); vec3 c=texture2D(t,p).rgb;
          acc+=min(max(c-.55,0.),vec3(2.))*open*w; w*=.955; }
        float fall=1.-smoothstep(.1,1.1,distance(vUv,uS));
        gl_FragColor=vec4(acc/40.*fall*uOn*vec3(1.15,.85,.55),1.);}`.replace(
        'void main(){',
        'float step_(float d){return d>.99999?1.:0.;}\n      void main(){',
      ),
      {
        t: { value: main.texture },
        tD: { value: main.depthTexture },
        uS: { value: new THREE.Vector2() },
        uOn: { value: 1 },
      },
    );
    const comp = pass(
      `uniform sampler2D t,tAO,tRay,b1,b2,tDof,tD; uniform float uAO,uRay,uBloom,uTime,uDof,uFocus,uNear,uFar; varying vec2 vUv; ${NOISE}
      void main(){ vec3 c=texture2D(t,vUv).rgb;
        /* depth of field: what lies well beyond (or right in front of) the subject goes soft */
        float z=uNear*uFar/(uFar-texture2D(tD,vUv).r*(uFar-uNear));
        float soft=max(smoothstep(uFocus*1.5,uFocus*4.,z),(1.-smoothstep(uFocus*.25,uFocus*.6,z))*.7);
        c=mix(c,texture2D(tDof,vUv).rgb,soft*uDof);
        c*=mix(1.,texture2D(tAO,vUv).r,uAO);
        c+=texture2D(tRay,vUv).rgb*uRay*.55;
        c+=(texture2D(b1,vUv).rgb*.16+texture2D(b2,vUv).rgb*.22)*uBloom;
        /* soft shoulder keeps the pastel sky from clipping */
        c=mix(c,.78+.22*(1.-exp(-(c-.78)/.22)),step(.78,c));
        c=pow(max(c,0.),vec3(1./2.2));
        float l=dot(c,vec3(.299,.587,.114));
        c=mix(vec3(l),c,1.16);                                       /* saturation */
        c+=vec3(-.012,.004,.022)*(1.-smoothstep(0.,.55,l));          /* cool shadows */
        c*=mix(vec3(1.),vec3(1.035,1.0,.95),smoothstep(.45,1.,l));   /* warm highlights */
        c=mix(c,c*c*(3.-2.*c),.34);                                  /* gentle contrast */
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.30;
        c+=(h21(gl_FragCoord.xy+fract(uTime))-.5)/110.;
        gl_FragColor=vec4(c,1.);}`,
      {
        t: { value: main.texture },
        tAO: { value: ao.texture },
        tRay: { value: rays.texture },
        b1: { value: b[0].texture },
        b2: { value: b[2].texture },
        uAO: { value: 1 },
        uRay: { value: 1 },
        uBloom: { value: 1 },
        uTime: U.uTime,
        tDof: { value: dof.texture },
        tD: { value: main.depthTexture },
        uDof: { value: 1 },
        uFocus: { value: 6 },
        uNear: { value: 0.2 },
        uFar: { value: 400 },
      },
    );
    let W = 2,
      H = 2,
      level = Q === 'low' ? 2 : 0,
      frames = 0,
      t0 = 0,
      apply = () => {};
    function size(w, h) {
      const r = renderer.getPixelRatio();
      W = Math.round(w * r);
      H = Math.round(h * r);
      main.setSize(W, H);
      const hw = W >> 1,
        hh = H >> 1;
      [ao, aoB, rays, dofA, dof, b[0], b[1]].forEach((x) => x.setSize(hw, hh));
      b[2].setSize(hw >> 2, hh >> 2);
      b[3].setSize(hw >> 2, hh >> 2);
      aoM.uniforms.uPx.value.set(1 / hw, 1 / hh);
      apply = () => size(w, h);
    }
    const sun = new V();
    function render(world, camera) {
      /* if frames are slow, drop the costliest effects one step at a time */
      if (!Q && level < 2 && !document.hidden) {
        const now = performance.now();
        if (frames === 20) t0 = now;
        if (++frames === 80) {
          if ((now - t0) / 60 > 34) {
            level++;
            renderer.setPixelRatio(level === 1 ? 1 : 0.8);
            apply();
          }
          frames = 0;
        }
      }
      renderer.setRenderTarget(main);
      renderer.render(world, camera);
      if (level < 1) {
        aoM.uniforms.uP.value.copy(camera.projectionMatrix);
        aoM.uniforms.uPI.value.copy(camera.projectionMatrixInverse);
        run(aoM, aoB);
        blur.uniforms.t.value = aoB.texture;
        blur.uniforms.d.value.set(1.2 / (W >> 1), 1.2 / (H >> 1));
        run(blur, ao);
      }
      comp.uniforms.uAO.value = level < 1 ? 1 : 0;
      sun.copy(U.uSunSky.value).multiplyScalar(100).add(camera.position).project(camera);
      const front = sun.z < 1 && Math.abs(sun.x) < 1.6 && Math.abs(sun.y) < 1.6;
      rayM.uniforms.uS.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5);
      rayM.uniforms.uOn.value = front ? 1 : 0;
      if (level < 2) run(rayM, rays);
      comp.uniforms.uRay.value = level < 2 ? 1 : 0;
      if (level < 2) {
        blur.uniforms.t.value = main.texture;
        blur.uniforms.d.value.set(1.3 / (W >> 1), 0);
        run(blur, dofA);
        blur.uniforms.t.value = dofA.texture;
        blur.uniforms.d.value.set(0, 1.3 / (H >> 1));
        run(blur, dof);
      }
      comp.uniforms.uDof.value = level < 2 ? 1 : 0;
      comp.uniforms.uFocus.value = camera.userData.focus || 6;
      comp.uniforms.uNear.value = camera.near;
      comp.uniforms.uFar.value = camera.far;
      run(bright, b[0]);
      for (const [a, c, div] of [
        [0, 1, 2],
        [2, 3, 8],
      ]) {
        if (a === 2) {
          blur.uniforms.t.value = b[0].texture;
          blur.uniforms.d.value.set(2 / (W >> 1), 0);
          run(blur, b[3]);
          blur.uniforms.t.value = b[3].texture;
          blur.uniforms.d.value.set(0, 2 / (H >> 1));
          run(blur, b[2]);
        }
        blur.uniforms.t.value = b[a].texture;
        blur.uniforms.d.value.set(1 / (W / div), 0);
        run(blur, b[c]);
        blur.uniforms.t.value = b[c].texture;
        blur.uniforms.d.value.set(0, 1 / (H / div));
        run(blur, b[a]);
      }
      run(comp, null);
    }
    return {
      size,
      render,
      get level() {
        return level;
      },
    };
  }

  return { U, NOISE, WIND, LIT, material, terrain, heightAt, shadows, particles, post, still, path };
})();