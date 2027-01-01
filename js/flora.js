/* Every plant here is drawn from shapes (no photos). Each model stands on the
   origin, is about 1 unit tall and faces +z. q = 1 is detailed, q = 0 is for far away. */
const Flora = (() => {
  THREE.ColorManagement.enabled = false;
  const V = THREE.Vector3,
    C = THREE.Color;
  let seed = 5;
  const R = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const col = (h) => new C(h),
    mix = (a, b, t) => col(a).lerp(col(b), Math.max(0, Math.min(1, t)));
  const M = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
  const rx = (a) => new THREE.Matrix4().makeRotationX(a),
    ry = (a) => new THREE.Matrix4().makeRotationY(a),
    rz = (a) => new THREE.Matrix4().makeRotationZ(a);
  const chain = (...m) => m.reduce((a, b) => a.multiply(b), new THREE.Matrix4());

  function builder() {
    const pos = [],
      clr = [],
      flt = [],
      idx = [],
      soft = [];
    const p = new V();
    const push = (v, c, f) => {
      pos.push(v.x, v.y, v.z);
      clr.push(c.r, c.g, c.b);
      flt.push(f);
    };
    const b = {
      grid(nu, nv, m, fn) {
        const s = pos.length / 3;
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            const o = fn((i / nu) * 2 - 1, j / nv);
            p.set(o[0], o[1], o[2]).applyMatrix4(m);
            push(p, o[3], o[4] || 0);
          }
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const a = s + j * (nu + 1) + i;
            idx.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
          }
      },
      /* petal or leaf: grows along +y; cup folds the sides up, curl bends the tip towards +z */
      petal(
        m,
        {
          len,
          wid,
          cup = 0.25,
          curl = 0,
          c0,
          c1 = c0,
          nu = 2,
          nv = 5,
          tip = 0.8,
          wave = 0,
          flut = 0.6,
          stripe,
        },
      ) {
        b.grid(nu, nv, m, (u, v) => {
          const w = wid * Math.pow(Math.max(0, Math.sin(Math.PI * (0.04 + 0.96 * Math.pow(v, tip)))), 0.65);
          let c = mix(c0, c1, v);
          if (stripe && Math.abs(u) < 0.2 && v > 0.15 && v < 0.6) c = col(stripe);
          c.multiplyScalar(1 - 0.14 * (1 - Math.abs(u)) * (1 - v * 0.5)); /* darker midrib */
          return [
            (u * w) / 2,
            v * len,
            cup * u * u * w * 0.5 + curl * v * v * len + Math.sin(u * 7 + v * 9) * wave * wid * v,
            c,
            flut * v,
          ];
        });
      },
      tube(pts, r0, r1, color, sides = 5, segs = 7) {
        const curve = new THREE.CatmullRomCurve3(pts.map((a) => new V(...a))),
          fr = curve.computeFrenetFrames(segs, false),
          s = pos.length / 3,
          c = col(color);
        for (let j = 0; j <= segs; j++) {
          const o = curve.getPointAt(j / segs),
            r = r0 + ((r1 - r0) * j) / segs;
          for (let i = 0; i <= sides; i++) {
            const a = (i / sides) * 6.2832;
            p.copy(o)
              .addScaledVector(fr.normals[j], Math.cos(a) * r)
              .addScaledVector(fr.binormals[j], Math.sin(a) * r);
            push(p, c, 0);
          }
        }
        for (let j = 0; j < segs; j++)
          for (let i = 0; i < sides; i++) {
            const a = s + j * (sides + 1) + i;
            idx.push(a, a + 1, a + sides + 2, a, a + sides + 2, a + sides + 1);
          }
      },
      ball(m, r, fn, w = 10, h = 7) {
        const g = new THREE.SphereGeometry(r, w, h),
          a = g.attributes.position,
          s = pos.length / 3;
        for (let i = 0; i < a.count; i++) {
          p.fromBufferAttribute(a, i);
          const c = fn(p);
          p.applyMatrix4(m);
          push(p, c, 0);
        }
        for (const i of g.index.array) idx.push(s + i);
      },
      count() {
        return pos.length / 3;
      },
      /* shade the vertices added since 'from' as one rounded head */
      round(from, c) {
        soft.push([from, pos.length / 3, c]);
      },
      done() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
        g.setAttribute('flut', new THREE.Float32BufferAttribute(flt, 1));
        g.setIndex(idx);
        g.computeVertexNormals();
        const nm = g.attributes.normal;
        for (const [a, z, c] of soft)
          for (let i = a; i < z; i++) {
            p.set(pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2]).normalize();
            nm.setXYZ(i, p.x, p.y, p.z);
          }
        return g;
      },
    };
    return b;
  }
  const seg = (q) => (q ? { nu: 2, nv: 5 } : { nu: 1, nv: 3 });
  const n_ = (q, hi, lo) => (q ? hi : lo);
  /* a ring of petals around the middle of a flower head */
  function ring(b, head, n, r, lift, tilt, o) {
    for (let i = 0; i < n; i++)
      b.petal(
        chain(
          head.clone(),
          rz((i / n) * 6.2832 + lift + R(-0.07, 0.07)),
          M(0, r, 0),
          rx(tilt + R(-0.12, 0.12)),
        ),
        o,
      );
  }
  function blade(b, q, at, turn, lean, len, wid, curl, c0 = '#2f5420', c1 = '#7a9c3c') {
    b.petal(chain(M(...at), ry(turn), rx(lean)), {
      len,
      wid,
      curl,
      cup: 0.5,
      c0,
      c1,
      ...seg(q),
      flut: 0.25,
      tip: 0.9,
    });
  }

  const models = {
    sunflower(b, q) {
      b.tube(
        [
          [0, 0, 0],
          [0.02, 0.4, -0.01],
          [0, 0.83, 0],
        ],
        0.016,
        0.012,
        '#5f7d2c',
        n_(q, 6, 4),
        n_(q, 7, 3),
      );
      for (let i = 0; i < n_(q, 6, 4); i++)
        blade(b, q, [0, 0.14 + i * 0.11, 0], i * 2.4, 1.05, 0.24 - i * 0.012, 0.15, 0.3);
      const h = chain(M(0, 0.86, 0.03), rx(-0.12)),
        s = seg(q);
      ring(b, h, n_(q, 21, 13), 0.06, 0, 0.14, {
        len: 0.125,
        wid: n_(q, 0.046, 0.07),
        c0: '#e98d00',
        c1: '#ffd62e',
        ...s,
      });
      ring(b, h, n_(q, 21, 0), 0.058, 0.15, 0.3, {
        len: 0.105,
        wid: 0.042,
        c0: '#d97800',
        c1: '#ffc414',
        ...s,
      });
      b.ball(
        chain(h.clone(), M(0, 0, 0.006), new THREE.Matrix4().makeScale(1, 1, 0.34)),
        0.082,
        (p) => {
          const d = Math.hypot(p.x, p.y) / 0.082,
            k = Math.sin(p.x * 620) * Math.sin(p.y * 620) * 0.5 + 0.5;
          return mix('#4a2a0c', d > 0.62 ? '#c07a14' : '#7a5a16', k);
        },
        n_(q, 26, 10),
        n_(q, 14, 6),
      );
    },
    dahlia(b, q, v) {
      const [c0, c1] = [
        ['#d8434a', '#ff9a78'],
        ['#c92f79', '#ff9ec6'],
        ['#e8702a', '#ffd089'],
        ['#8e2b8c', '#e39be0'],
      ][v];
      [
        [0, 0.82, 0, 1],
        [-0.21, 0.6, 0.06, 0.82],
        [0.2, 0.68, -0.04, 0.86],
      ].forEach(([x, y, z, k], n) => {
        b.tube(
          [
            [0, 0, 0],
            [x * 0.4, y * 0.55, z],
            [x, y, z],
          ],
          0.011,
          0.009,
          '#4f7328',
          n_(q, 5, 3),
          n_(q, 6, 2),
        );
        const h = chain(M(x, y + 0.03, z), rx(-0.55), ry(x * 1.2));
        for (let l = 0; l < n_(q, 6, 3); l++) {
          const f = l / n_(q, 5, 2.4);
          ring(
            b,
            chain(h.clone(), M(0, 0, l * 0.012 * n_(q, 1, 2))),
            Math.round(n_(q, 18, 11) * (1 - f * 0.45)),
            0.012,
            l * 0.4,
            0.08 + f * 1.15,
            {
              len: 0.17 * k * (1 - f * 0.55),
              wid: 0.062 * k * n_(q, 1, 1.5),
              cup: 0.8,
              c0,
              c1: mix(c1, '#fff0d0', f * 0.5),
              ...seg(q),
              tip: 0.7,
              flut: 0.35,
            },
          );
        }
        b.ball(chain(h.clone(), M(0, 0, 0.05)), 0.028 * k, () => mix(c0, '#ffcf5a', 0.5), 6, 5);
      });
      for (let i = 0; i < n_(q, 9, 5); i++)
        blade(b, q, [0, 0.06 + R(0, 0.3), 0], i * 2.4, R(0.75, 1.25), R(0.2, 0.3), 0.13, 0.25);
    },
    hydrangea(b, q, v) {
      const hues = [
        ['#3f63cc', '#8fb0f5'],
        ['#7447c4', '#bd98ee'],
        ['#cc4a8c', '#f7a6cb'],
        ['#3f8fcf', '#a9d8f7'],
      ];
      [
        [0, 0.76, 0, 0.2],
        [-0.27, 0.55, 0.1, 0.165],
        [0.28, 0.6, 0.04, 0.17],
        [0.05, 0.5, 0.24, 0.15],
        [-0.08, 0.64, -0.2, 0.16],
      ]
        .slice(0, n_(q, 5, 4))
        .forEach(([x, y, z, r], n) => {
          const [a, c] = hues[(v + (n > 2 ? 1 : 0)) % 4],
            N = n_(q, 70, 24);
          b.tube(
            [
              [0, 0, 0],
              [x * 0.6, y * 0.6, z * 0.6],
              [x, y, z],
            ],
            0.012,
            0.01,
            '#54762b',
            4,
            n_(q, 4, 2),
          );
          b.ball(M(x, y, z), r * 0.8, () => mix(a, '#3f6a3a', 0.35), n_(q, 10, 7), n_(q, 7, 5));
          const from = b.count();
          for (let i = 0; i < N * 1.5; i++) {
            const ny = 1 - ((2 * (i + 0.5)) / (N * 1.5)) * 0.9,
              t = i * 2.39996,
              s = Math.sqrt(1 - ny * ny),
              d = new V(Math.cos(t) * s, ny, Math.sin(t) * s),
              o = r * R(0.8, 1.18);
            const m = new THREE.Matrix4()
                .lookAt(d, new V(), new V(0, 1, 0))
                .setPosition(x + d.x * o, y + d.y * o * 0.85, z + d.z * o),
              tone = R(0, 1);
            for (let k = 0; k < 4; k++)
              b.petal(chain(m.clone(), rz(k * 1.5708 + t), rx(0.28)), {
                len: r * n_(q, 0.24, 0.4),
                wid: r * n_(q, 0.27, 0.46),
                cup: 0.35,
                c0: mix(a, c, tone * 0.6),
                c1: mix(c, '#ffffff', tone * 0.25),
                nu: q ? 2 : 1,
                nv: q ? 4 : 2,
                tip: 0.62,
                flut: 0.3,
              });
            if (q)
              b.ball(
                M(x + d.x * o * 1.03, y + d.y * o * 0.88, z + d.z * o * 1.03),
                0.007,
                () => col('#e8e6c0'),
                4,
                3,
              );
          }
          b.round(from, [x, y, z]);
          for (let i = 0; i < n_(q, 5, 3); i++)
            b.petal(chain(M(x, y - r * 0.75, z), ry(i * 1.33 + n), rx(1.35 + R(-0.2, 0.2))), {
              len: r * R(1.7, 2.1),
              wid: r * 1.15,
              cup: 0.6,
              curl: 0.12,
              c0: '#234a1c',
              c1: '#5c9436',
              ...seg(q),
              flut: 0.3,
            });
        });
      for (let i = 0; i < n_(q, 16, 8); i++)
        blade(
          b,
          q,
          [R(-0.06, 0.06), R(0.05, 0.42), R(-0.06, 0.06)],
          i * 2.4,
          R(0.7, 1.3),
          R(0.22, 0.34),
          R(0.15, 0.2),
          0.2,
          '#27501f',
          '#5f9438',
        );
    },
    lotus(b, q, v) {
      const [c0, c1] = [
        ['#ffd7e4', '#e4559a'],
        ['#fff3f4', '#f08ab8'],
      ][v % 2];
      for (let k = 0; k < n_(q, 3, 2); k++) {
        const a = k * 2.3 + 0.6,
          r = 0.36 + k * 0.04,
          x = Math.cos(a) * 0.36,
          z = Math.sin(a) * 0.36;
        b.grid(n_(q, 28, 12), 3, M(x, 0.015 + k * 0.006, z), (u, t) => {
          const g = (u + 1) * 2.98 + 0.16 + a,
            d = t * r;
          return [
            Math.cos(g) * d,
            t * t * 0.035 + Math.sin(g * 9) * 0.008 * t,
            Math.sin(g) * d,
            mix('#5f8f3c', '#2c5a2a', t * 0.8 + (Math.sin(g * 14) > 0.8 ? -0.3 : 0)),
          ];
        });
      }
      b.tube(
        [
          [0, 0, 0],
          [0, 0.14, 0],
          [0, 0.27, 0],
        ],
        0.02,
        0.018,
        '#4f7a30',
        5,
        3,
      );
      const h = chain(M(0, 0.28, 0), rx(-1.5708));
      [
        [10, 0.34, 0.17, 0.3],
        [10, 0.31, 0.15, 0.72],
        [8, 0.27, 0.12, 1.12],
      ].forEach(([n, len, wid, tilt], l) =>
        ring(b, h, n_(q, n, n - 3), 0.045, l * 0.33, tilt, {
          len,
          wid: wid * n_(q, 1, 1.3),
          cup: 0.95,
          curl: 0.18,
          c0,
          c1,
          ...seg(q),
          tip: 0.95,
          flut: 0.25,
        }),
      );
      b.ball(
        chain(M(0, 0.37, 0), new THREE.Matrix4().makeScale(1, 0.6, 1)),
        0.075,
        (p) => mix('#e8c021', '#f7df63', p.y * 9),
        10,
        6,
      );
      for (let i = 0; i < n_(q, 22, 8); i++) {
        const a = i * 2.4;
        b.tube(
          [
            [Math.cos(a) * 0.05, 0.34, Math.sin(a) * 0.05],
            [Math.cos(a) * 0.1, 0.46, Math.sin(a) * 0.1],
          ],
          0.004,
          0.007,
          '#ffb312',
          3,
          2,
        );
      }
    },
    gladiolus(b, q, v) {
      const [c0, c1] = [
        ['#ffe9d6', '#ee6f80'],
        ['#fff0c2', '#f0503c'],
        ['#f7e6ff', '#b357c9'],
      ][v];
      b.tube(
        [
          [0, 0, 0],
          [0.01, 0.5, 0],
          [0.02, 1, 0.01],
        ],
        0.012,
        0.005,
        '#5b8030',
        n_(q, 5, 3),
        n_(q, 8, 3),
      );
      [-0.14, 0.12, 0.02, -0.05].forEach((t, i) =>
        blade(
          b,
          q,
          [t * 0.4, 0, i * 0.01 - 0.02],
          t * 9,
          0.1 + Math.abs(t),
          0.55 + i * 0.05,
          0.05,
          0.12,
          '#35602a',
          '#8cab45',
        ),
      );
      for (let i = 0; i < n_(q, 10, 6); i++) {
        const f = i / n_(q, 9, 5),
          side = i % 2 ? 1 : -1,
          y = 0.4 + f * 0.45,
          k = 1 - f * 0.42;
        const h = chain(M(side * 0.045 * k, y, 0.035), ry(side * 0.65), rx(-0.15));
        ring(b, h, 3, 0.008, 0, 0.75, {
          len: 0.13 * k,
          wid: 0.085 * k,
          cup: 0.6,
          curl: -0.22,
          wave: 0.16,
          c0,
          c1,
          ...seg(q),
          flut: 0.5,
        });
        ring(b, h, 3, 0.008, 1.05, 0.95, {
          len: 0.115 * k,
          wid: 0.065 * k,
          cup: 0.6,
          curl: -0.2,
          wave: 0.14,
          c0,
          c1,
          ...seg(q),
          flut: 0.5,
        });
      }
      for (let i = 0; i < 4; i++)
        b.petal(chain(M(0.01 + (i % 2 ? 0.012 : -0.012), 0.88 + i * 0.035, 0), rz((i % 2 ? -1 : 1) * 0.3)), {
          len: 0.07,
          wid: 0.026,
          cup: 0.9,
          c0: '#7b9a3a',
          c1,
          ...seg(q),
        });
    },
    dandelion(b, q) {
      const stems = [
        [0, 0.92, 0],
        [-0.2, 0.7, 0.08],
        [0.19, 0.78, -0.05],
        [0.08, 0.52, 0.18],
        [-0.12, 0.56, -0.14],
      ];
      stems.forEach(([x, y, z], n) => {
        b.tube(
          [
            [x * 0.2, 0, z * 0.2],
            [x * 0.6, y * 0.55, z * 0.6],
            [x, y, z],
          ],
          0.008,
          0.006,
          '#7d9a44',
          n_(q, 5, 3),
          n_(q, 5, 2),
        );
        if (n === 3) {
          const h = chain(M(x, y, z), rx(-1.1));
          for (let l = 0; l < 3; l++)
            ring(b, h, n_(q, 26 - l * 5, 9), 0.008, l * 0.3, 0.12 + l * 0.35, {
              len: 0.09 - l * 0.018,
              wid: n_(q, 0.014, 0.03),
              c0: '#f2a900',
              c1: '#ffe23a',
              ...seg(q),
            });
          return;
        }
        const N = n_(q, 95, 28),
          r = 0.105;
        b.ball(M(x, y, z), 0.02, () => col('#9a8a5c'), 6, 4);
        for (let i = 0; i < N; i++) {
          const ny = 1 - (2 * (i + 0.5)) / N,
            t = i * 2.39996,
            s = Math.sqrt(1 - ny * ny),
            d = new V(Math.cos(t) * s, ny, Math.sin(t) * s);
          const m = new THREE.Matrix4()
            .makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d))
            .setPosition(x, y, z);
          b.grid(1, 1, m, (u, v) => [u * 0.0016, v * r * 0.92, 0, col('#d9d6c4'), v * 0.5]);
          for (let k = 0; k < n_(q, 3, 1); k++)
            b.grid(1, 1, chain(m.clone(), M(0, r * 0.9, 0), ry(k * 1.05)), (u, v) => [
              u * n_(q, 0.003, 0.011),
              v * 0.03 + Math.abs(u) * 0.012,
              0,
              col('#ffffff'),
              0.8,
            ]);
        }
      });
      for (let i = 0; i < 8; i++) blade(b, q, [0, 0.02, 0], i * 0.8, R(1, 1.35), R(0.2, 0.3), 0.07, 0.2);
    },
    orchid(b, q, v) {
      const [c0, c1, lip] = [
        ['#e9c4f5', '#b866d6', '#8a1a8f'],
        ['#ffffff', '#f1d6ee', '#c2187a'],
      ][v % 2];
      const pts = [
          [0, 0, 0],
          [-0.03, 0.45, 0],
          [0.02, 0.82, 0.02],
          [0.17, 0.98, 0.04],
          [0.36, 0.9, 0.06],
        ],
        curve = new THREE.CatmullRomCurve3(pts.map((a) => new V(...a)));
      b.tube(pts, 0.009, 0.005, '#4f6e28', n_(q, 5, 3), n_(q, 12, 5));
      for (let i = 0; i < n_(q, 7, 5); i++) {
        const o = curve.getPointAt(0.42 + (i / n_(q, 6, 4)) * 0.55),
          k = 1 - i * 0.045,
          s = seg(q),
          h = chain(
            M(o.x + (i % 2 ? 0.06 : -0.06), o.y, o.z + 0.06),
            ry(i % 2 ? 0.3 : -0.3),
            rz(R(-0.2, 0.2)),
          );
        for (const a of [0, 2.45, -2.45])
          b.petal(chain(h.clone(), rz(a), rx(0.1)), {
            len: 0.12 * k,
            wid: 0.072 * k,
            cup: 0.3,
            c0: c1,
            c1: c0,
            ...s,
            flut: 0.4,
          });
        for (const a of [1.45, -1.45])
          b.petal(chain(h.clone(), M(0, 0, 0.008), rz(a), rx(0.12)), {
            len: 0.125 * k,
            wid: 0.135 * k,
            cup: 0.3,
            c0: c1,
            c1: c0,
            ...s,
            tip: 1.25,
            flut: 0.4,
          });
        b.petal(chain(h.clone(), M(0, 0, 0.014), rz(3.1416), rx(0.75)), {
          len: 0.07 * k,
          wid: 0.05 * k,
          cup: 1,
          curl: 0.6,
          c0: lip,
          c1: '#d9369f',
          ...s,
        });
        b.ball(chain(h.clone(), M(0, -0.004, 0.03)), 0.012 * k, () => col('#ffcf2a'), 5, 4);
      }
      for (let i = 0; i < 5; i++)
        blade(
          b,
          q,
          [0, 0.02, 0],
          i * 1.35 - 2.6,
          R(0.85, 1.15),
          R(0.3, 0.4),
          0.15,
          0.3,
          '#1f4a22',
          '#4f8a38',
        );
    },
    screwpine(b, q) {
      b.tube(
        [
          [0, 0, 0],
          [0.01, 0.2, 0],
          [0, 0.46, 0],
        ],
        0.05,
        0.038,
        '#8a7652',
        n_(q, 7, 5),
        n_(q, 6, 3),
      );
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        b.tube(
          [
            [0, 0.24 + (i % 3) * 0.04, 0],
            [Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12],
            [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2],
          ],
          0.017,
          0.012,
          '#9a855c',
          4,
          n_(q, 5, 2),
        );
      }
      for (let i = 0; i < n_(q, 58, 30); i++) {
        const f = i / n_(q, 58, 30);
        b.petal(chain(M(0, 0.4 + f * 0.17, 0), ry(i * 2.39996), rx(1.25 - f * 1.0)), {
          len: 0.56 - f * 0.12,
          wid: n_(q, 0.052, 0.085),
          cup: 1.1,
          curl: 0.34 - f * 0.2,
          c0: '#2e5b2c',
          c1: '#a6bd58',
          ...seg(q),
          tip: 0.55,
          flut: 0.35,
        });
      }
      /* ketaki: pale cream bracts around hanging scented tassels */
      for (let i = 0; i < n_(q, 9, 6); i++)
        b.petal(chain(M(0, 0.58, 0), ry(i * 2.39996), rx(0.3 + i * 0.075)), {
          len: 0.34 - i * 0.008,
          wid: 0.09,
          cup: 1,
          curl: 0.16,
          c0: '#fff9df',
          c1: '#f1d98a',
          ...seg(q),
          tip: 0.7,
          flut: 0.4,
        });
      for (let i = 0; i < n_(q, 9, 5); i++) {
        const a = i * 2.4,
          r = 0.02 + (i % 3) * 0.025;
        b.tube(
          [
            [0, 0.66, 0],
            [Math.cos(a) * r, 0.82 - (i % 3) * 0.04, Math.sin(a) * r],
            [Math.cos(a) * r * 2.6, 0.76 - (i % 4) * 0.05, Math.sin(a) * r * 2.6],
          ],
          0.014,
          0.009,
          i % 2 ? '#ffe9a0' : '#fff6cf',
          5,
          n_(q, 7, 3),
        );
      }
    },
    tulip(b, q, v) {
      const [c0, c1] = [
        ['#b50f1f', '#f23a36'],
        ['#f2a900', '#ffe34a'],
        ['#e2568c', '#ffb3cf'],
        ['#5e2a8f', '#a367d6'],
        ['#e9e4d0', '#ffffff'],
        ['#e85d04', '#ffa62b'],
      ][v];
      [
        [0, 0.76, 0],
        [-0.16, 0.62, 0.07],
        [0.15, 0.67, -0.06],
      ].forEach(([x, y, z]) => {
        b.tube(
          [
            [x * 0.3, 0, z * 0.3],
            [x * 0.7, y * 0.55, z * 0.7],
            [x, y, z],
          ],
          0.011,
          0.009,
          '#5d8a34',
          n_(q, 5, 3),
          n_(q, 5, 2),
        );
        const h = chain(M(x, y, z), rx(-1.5708), rz(R(0, 6)));
        for (const [t, a] of [
          [1.0, 0],
          [1.18, 1.047],
        ])
          ring(b, h, 3, 0.022, a, t, {
            len: 0.2,
            wid: 0.15,
            cup: 1.1,
            curl: 0.3,
            c0,
            c1,
            ...seg(q),
            tip: 1.05,
            flut: 0.2,
          });
      });
      for (let i = 0; i < 4; i++)
        blade(b, q, [0, 0, 0], i * 1.7, R(0.2, 0.5), R(0.4, 0.52), 0.1, 0.14, '#3b6b34', '#86ad5a');
    },
    iris(b, q, v) {
      const [c0, c1] = [
        ['#3b1fa8', '#8b6cf0'],
        ['#5a2a9c', '#c08ae8'],
        ['#e8e4ff', '#8f8fe8'],
      ][v];
      [
        [0, 0.84, 0],
        [0.14, 0.66, 0.05],
      ].forEach(([x, y, z]) => {
        b.tube(
          [
            [0, 0, 0],
            [x * 0.5, y * 0.5, z],
            [x, y, z],
          ],
          0.011,
          0.008,
          '#54802f',
          n_(q, 5, 3),
          n_(q, 5, 2),
        );
        const h = chain(M(x, y, z), rx(-1.5708)),
          s = seg(q);
        ring(b, h, 3, 0.018, 0, -0.15, {
          len: 0.17,
          wid: 0.11,
          cup: 0.2,
          curl: -0.45,
          wave: 0.07,
          c0,
          c1,
          stripe: '#ffd21f',
          ...s,
          tip: 1.15,
        });
        ring(b, h, 3, 0.012, 1.047, 1.15, {
          len: 0.16,
          wid: 0.095,
          cup: 0.6,
          curl: 0.3,
          wave: 0.09,
          c0,
          c1,
          ...s,
          tip: 1.1,
        });
      });
      for (let i = 0; i < 5; i++)
        blade(
          b,
          q,
          [R(-0.03, 0.03), 0, R(-0.03, 0.03)],
          i * 1.3,
          R(0.05, 0.3),
          R(0.45, 0.72),
          0.045,
          0.14,
          '#2f5f30',
          '#7fa64a',
        );
    },
    mum(b, q, v) {
      const [c0, c1] = [
        ['#f0e6b8', '#ffffff'],
        ['#e8a400', '#ffe45c'],
        ['#9a5fb8', '#e8c4f4'],
        ['#b83a2a', '#f58a4a'],
      ][v];
      [
        [0, 0.8, 0, 1],
        [-0.19, 0.6, 0.08, 0.85],
        [0.18, 0.66, -0.03, 0.9],
      ].forEach(([x, y, z, k]) => {
        b.tube(
          [
            [0, 0, 0],
            [x * 0.5, y * 0.55, z],
            [x, y, z],
          ],
          0.01,
          0.008,
          '#517426',
          n_(q, 5, 3),
          n_(q, 5, 2),
        );
        const h = chain(M(x, y, z), rx(-0.75));
        for (let l = 0; l < n_(q, 5, 3); l++) {
          const f = l / n_(q, 4, 2);
          ring(b, h, Math.round(n_(q, 30, 13) * (1 - f * 0.4)), 0.01, l * 0.33, 0.05 + f * 1.1, {
            len: 0.15 * k * (1 - f * 0.45),
            wid: n_(q, 0.024, 0.052),
            cup: 0.9,
            curl: 0.28,
            c0,
            c1,
            ...seg(q),
            tip: 1.1,
            flut: 0.45,
          });
        }
      });
      for (let i = 0; i < n_(q, 10, 6); i++)
        blade(b, q, [0, 0.04 + R(0, 0.4), 0], i * 2.4, R(0.7, 1.3), R(0.14, 0.22), 0.09, 0.2);
    },
    marigold(b, q, v) {
      const [c0, c1] = [
        ['#d85a00', '#ff9d0a'],
        ['#e89a00', '#ffd21a'],
        ['#a8300a', '#f46a12'],
      ][v];
      [
        [0, 0.82, 0, 1],
        [-0.24, 0.62, 0.1, 0.85],
        [0.23, 0.68, -0.06, 0.9],
        [0.05, 0.55, 0.2, 0.75],
      ]
        .slice(0, n_(q, 4, 3))
        .forEach(([x, y, z, k]) => {
          b.tube(
            [
              [0, 0, 0],
              [x * 0.5, y * 0.55, z * 0.5],
              [x, y, z],
            ],
            0.012,
            0.012,
            '#4c7028',
            n_(q, 5, 3),
            n_(q, 4, 2),
          );
          const h = chain(M(x, y, z), rx(-0.9));
          for (let l = 0; l < n_(q, 5, 3); l++) {
            const f = l / n_(q, 4, 2);
            ring(
              b,
              chain(h.clone(), M(0, 0, l * 0.018 * n_(q, 1, 1.8))),
              Math.round(n_(q, 15, 9) * (1 - f * 0.4)),
              0.012,
              l * 0.55,
              0.15 + f * 0.95,
              {
                len: 0.13 * k * (1 - f * 0.45),
                wid: 0.085 * k * n_(q, 1, 1.3),
                cup: 0.4,
                wave: 0.22,
                c0,
                c1,
                ...seg(q),
                tip: 1.35,
                flut: 0.3,
              },
            );
          }
        });
      for (let i = 0; i < n_(q, 22, 10); i++)
        blade(
          b,
          q,
          [0, 0.03 + R(0, 0.45), 0],
          i * 2.4,
          R(0.6, 1.3),
          R(0.14, 0.24),
          0.045,
          0.15,
          '#2c5424',
          '#6c9438',
        );
    },
    /* leafy filler that covers bare soil */
    bush(b, q, v) {
      const [c0, c1] = [
        ['#2d5522', '#79a23c'],
        ['#3c6428', '#a3b84a'],
        ['#25492a', '#5d8c4a'],
      ][v];
      for (let i = 0; i < n_(q, 70, 30); i++) {
        const a = R(0, 6.283),
          r = Math.sqrt(R()) * 0.55;
        b.petal(
          chain(
            M(Math.cos(a) * r, R(0.02, 0.75) * (1 - r), Math.sin(a) * r),
            ry(R(0, 6.28)),
            rx(R(0.4, 1.4)),
          ),
          {
            len: R(0.2, 0.34) * n_(q, 1, 1.25),
            wid: R(0.11, 0.17) * n_(q, 1, 1.35),
            cup: 0.6,
            curl: 0.25,
            c0,
            c1,
            nu: q ? 2 : 1,
            nv: q ? 3 : 2,
            flut: 0.5,
          },
        );
      }
    },
    /* orchard trees grown by fractal branching: each limb splits into three smaller ones */
    tree(b, q, v) {
      const [c0, c1] = [
        ['#3d6a24', '#a9c648'],
        ['#54782a', '#d4c94e'],
        ['#e98fb0', '#ffe3ee'],
      ][v];
      const depth = q ? 4 : 3,
        tips = [],
        Y = new V(0, 1, 0);
      const limb = (o, dir, len, rad, n) => {
        const end = o.clone().addScaledVector(dir, len),
          mid = o
            .clone()
            .addScaledVector(dir, len * 0.5)
            .add(new V(R(-1, 1), R(-0.3, 0.6), R(-1, 1)).multiplyScalar(len * 0.09));
        b.tube(
          [o.toArray(), mid.toArray(), end.toArray()],
          rad,
          rad * 0.62,
          '#6b4a30',
          n > depth - 2 ? (q ? 8 : 5) : 3,
          n > depth - 2 ? 3 : 2,
        );
        if (!n) {
          tips.push(end);
          return;
        }
        const side = new V().crossVectors(dir, Math.abs(dir.y) > 0.9 ? new V(1, 0, 0) : Y).normalize(),
          turn = R(0, 6.28);
        for (let i = 0; i < 3; i++) {
          const axis = side.clone().applyAxisAngle(dir, turn + i * 2.094);
          const nd = dir.clone().applyAxisAngle(axis, R(0.45, 0.85));
          nd.y += 0.22;
          nd.normalize();
          limb(
            i ? end.clone() : o.clone().addScaledVector(dir, len * 0.85),
            nd,
            len * R(0.66, 0.8),
            rad * 0.6,
            n - 1,
          );
        }
      };
      limb(new V(), new V(R(-0.05, 0.05), 1, R(-0.05, 0.05)).normalize(), 0.3, 0.05, depth);
      const per = q ? 15 : 17;
      for (const t of tips)
        for (let i = 0; i < per; i++) {
          const d = new V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(0.085);
          b.petal(chain(M(t.x + d.x, t.y + d.y, t.z + d.z), ry(R(0, 6.28)), rx(R(0.3, 2.2))), {
            len: q ? R(0.045, 0.07) : R(0.075, 0.105),
            wid: q ? R(0.03, 0.045) : R(0.048, 0.072),
            cup: 0.5,
            c0: mix(c0, c1, d.y * 6 + 0.4),
            c1,
            nu: 1,
            nv: 2,
            flut: 0.7,
          });
        }
      if (v < 2)
        for (let i = 0; i < (q ? 44 : 20); i++) {
          const t = tips[Math.floor(R(0, tips.length))];
          b.ball(
            M(t.x + R(-0.05, 0.05), t.y - R(0.02, 0.08), t.z + R(-0.05, 0.05)),
            0.022,
            (p) => mix(v ? '#e8a31c' : '#b8141c', v ? '#ffdd55' : '#f4573a', p.y * 25 + 0.5),
            q ? 8 : 6,
            q ? 6 : 4,
          );
        }
    },
  };
  const cache = {};
  return (name, variant = 0, q = 1) => {
    const key = name + variant + q;
    if (!cache[key]) {
      const b = builder();
      models[name](b, q, variant);
      cache[key] = b.done();
    }
    return cache[key];
  };
})();