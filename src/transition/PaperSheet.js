import * as THREE from 'three'

// A full-screen sheet of paper (showing a snapshot of the page) that crumples into a ball.
// Positions are computed on the CPU per frame; units are CSS px with y up and z = 0 the page.

const hash = (x, y, z) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return h - Math.floor(h)
}
// Smooth 3D value noise in [0, 1].
function vnoise(x, y, z) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const f = (t) => t * t * (3 - 2 * t)
  const xf = f(x - xi)
  const yf = f(y - yi)
  const zf = f(z - zi)
  const l = (a, b, t) => a + (b - a) * t
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz)
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf
  )
}
const ridged = (x, y, z) => 1 - Math.abs(2 * vnoise(x, y, z) - 1)

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`
// Faceted paper: normals from screen-space derivatives give crisp creases. Lighting is
// normalised so the flat sheet shows the snapshot's exact colours (no jump at the swap).
const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uLight;
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (dot(N, cameraPosition - vWorld) < 0.0) N = -N;
    vec3 L = normalize(uLight);
    vec4 tex = texture2D(uMap, vUv);
    // Anything the snapshot left see-through is plain paper, never black.
    vec3 paper = vec3(1.0, 0.996, 0.988);
    vec3 front = mix(paper, tex.rgb, tex.a);
    vec3 base = gl_FrontFacing ? front : vec3(0.95, 0.94, 0.91);
    float diff = max(dot(N, L), 0.0);
    float flatDiff = max(L.z, 0.0);
    vec3 col = base * (0.42 + 0.62 * diff) / (0.42 + 0.62 * flatDiff);
    // a touch of sheen on creases facing the light
    vec3 H = normalize(L + normalize(cameraPosition - vWorld));
    col += pow(max(dot(N, H), 0.0), 18.0) * 0.06 * (1.0 - step(0.999, N.z));
    gl_FragColor = vec4(col, 1.0);
  }
`

export class PaperSheet {
  constructor(scene) {
    this.scene = scene
    this.mesh = null
    this.q = new THREE.Quaternion()
    this.v = new THREE.Vector3()
  }

  // Build the sheet for a page snapshot (canvas) covering a W×H viewport.
  build(canvas, W, H) {
    this.dispose()
    this.W = W
    this.H = H
    const tex = new THREE.CanvasTexture(canvas)
    tex.anisotropy = 4
    const sx = Math.max(24, Math.round(90 * Math.min(1, W / H)))
    const sy = Math.max(24, Math.round(90 * Math.min(1, H / W)))
    const geo = new THREE.PlaneGeometry(W, H, sx, sy)
    geo.translate(W / 2, H / 2, 0)
    const pos = geo.attributes.position
    const uv = geo.attributes.uv
    const n = pos.count
    this.base = new Float32Array(n * 2)
    this.ball = new Float32Array(n * 3)
    this.wrinkle = new Float32Array(n)
    this.delay = new Float32Array(n)
    const diag = Math.hypot(W, H)
    const half = diag / 2
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const u = uv.getX(i)
      const v = uv.getY(i)
      this.base[i * 2] = x
      this.base[i * 2 + 1] = y
      // Near the hand (top centre) crumples first.
      this.delay[i] = Math.hypot(x - W / 2, y - H) / diag
      this.wrinkle[i] = ridged(u * 7.3, v * 7.3 * (H / W), 0.37) * 0.7 + ridged(u * 17, v * 17 * (H / W), 4.1) * 0.3
      // Wrap the sheet around a sphere like a sack (page centre in front, edges behind)…
      const dx = x - W / 2
      const dy = y - H / 2
      const r = Math.min(1, Math.hypot(dx, dy) / half)
      const th = r * Math.PI * 0.97
      const ph = Math.atan2(dy, dx)
      let bx = Math.sin(th) * Math.cos(ph)
      let by = Math.sin(th) * Math.sin(ph)
      let bz = Math.cos(th)
      // …then warp and crease it so it looks scrunched rather than wrapped.
      bx += 0.55 * (vnoise(bx * 2.3 + 1.7, by * 2.3, bz * 2.3) - 0.5)
      by += 0.55 * (vnoise(bx * 2.3, by * 2.3 + 5.1, bz * 2.3) - 0.5)
      bz += 0.55 * (vnoise(bx * 2.3, by * 2.3, bz * 2.3 + 9.3) - 0.5)
      const len = Math.hypot(bx, by, bz) || 1
      const k = (0.66 + 0.34 * ridged(bx * 4.6, by * 4.6, bz * 4.6)) / len
      this.ball[i * 3] = bx * k
      this.ball[i * 3 + 1] = by * k
      this.ball[i * 3 + 2] = bz * k
    }
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uLight: { value: new THREE.Vector3(-0.45, 0.55, 1) } },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: THREE.DoubleSide,
    })
    this.mesh = new THREE.Mesh(geo, mat)
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.scene.add(this.mesh)
    this.update(0, new THREE.Vector3(W / 2, H * 0.68, 60), 60, 0)
  }

  // t: 0 = flat page, 1 = paper ball of radius R centred at C (world px). spin: radians.
  update(t, C, R, spin) {
    if (!this.mesh) return
    const pos = this.mesh.geometry.attributes.position
    const n = pos.count
    const amp = Math.min(this.W, this.H) * 0.05
    this.q.setFromEuler(new THREE.Euler(spin * 0.6, spin, spin * 0.3))
    const v = this.v
    for (let i = 0; i < n; i++) {
      let p = Math.min(1, Math.max(0, t * 1.45 - this.delay[i] * 0.45))
      p = p * p * (3 - 2 * p)
      const fx = this.base[i * 2]
      const fy = this.base[i * 2 + 1]
      const fz = amp * this.wrinkle[i] * Math.sin(Math.PI * p) // creases rise as it scrunches
      v.set(this.ball[i * 3], this.ball[i * 3 + 1], this.ball[i * 3 + 2]).applyQuaternion(this.q)
      const bx = C.x + R * v.x
      const by = C.y + R * v.y
      const bz = C.z + R * v.z
      pos.setXYZ(i, fx + (bx - fx) * p, fy + (by - fy) * p, fz + (bz - fz) * p)
    }
    pos.needsUpdate = true
    // Flat paper sitting on the page shouldn't shadow itself; once it lifts, it should.
    this.mesh.castShadow = t > 0.12
  }

  show(v) {
    if (this.mesh) this.mesh.visible = v
  }

  dispose() {
    if (!this.mesh) return
    this.scene.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh.material.uniforms.uMap.value.dispose()
    this.mesh.material.dispose()
    this.mesh = null
  }
}
