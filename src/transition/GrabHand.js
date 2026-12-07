import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { PaperSheet } from './PaperSheet.js'
import { knitTexture, makeFinger, addNail, skinDetailTexture, makeSkinMaterial, addSkinAttribute, PALETTE } from '../KeyboardScene.jsx'

// The realistic right hand (same model + skin as the typing hands) reaching in from the top
// of the screen to pinch the page. Scene units are CSS pixels; z = 0 is the page surface.
const FOV = 25
const lerp = (a, b, t) => a + (b - a) * t

export class GrabHand {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap

    this.scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.environment = this.env
    this.scene.environmentIntensity = 0.35
    this.scene.add(new THREE.HemisphereLight('#fff6ea', '#8c7562', 1.1))
    this.sun = new THREE.DirectionalLight('#fff0dc', 2.3)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.radius = 8
    this.sun.shadow.bias = -0.0005
    this.scene.add(this.sun, this.sun.target)

    // Only the hand's shadow is drawn on the page.
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.22 }))
    this.ground.receiveShadow = true
    this.scene.add(this.ground)

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 20000)
    this.root = new THREE.Group()
    this.root.visible = false
    this.scene.add(this.root)
    this.sheet = new PaperSheet(this.scene) // the page, crumpled in the hand

    this.pos = new THREE.Vector3()
    this.quat = new THREE.Quaternion()
    this.resize()
    this.ready = this.load().catch(() => (this.failed = true))
  }

  resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    this.w = w
    this.h = h
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    const d = h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    this.camera.position.set(w / 2, h / 2, d)
    this.camera.near = d * 0.1
    this.camera.far = d * 3
    this.camera.lookAt(w / 2, h / 2, 0)
    this.camera.updateProjectionMatrix()
    this.ground.scale.set(w * 1.4, h * 1.4, 1)
    this.ground.position.set(w / 2, h / 2, 0.5) // just above the flat sheet so the hand's shadow shows on it
    // Light from the top left, a little in front of the page.
    this.sun.position.set(w * 0.15, h * 1.25, 1600)
    this.sun.target.position.set(w / 2, h / 2, 0)
    const sc = this.sun.shadow.camera
    const half = Math.max(w, h) * 0.8
    Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 10, far: 6000 })
    sc.updateProjectionMatrix()
    // Hand size: wrist to fingertip ≈ 42% of the screen height (clamped for very wide/short screens).
    this.scale = Math.min(h * 0.42, w * 0.5) / 0.177
  }

  async load() {
    const gltf = await new GLTFLoader().loadAsync('/hands/right.glb')
    const model = gltf.scene
    const bone = (n) => model.getObjectByName(n)
    let mesh
    model.traverse((o) => {
      if (o.isSkinnedMesh) mesh = o
    })
    model.updateMatrixWorld(true)
    const palmN = new THREE.Vector3(-1, 0, 0) // right hand: palm faces −x in model space

    const skin = makeSkinMaterial(skinDetailTexture())
    addSkinAttribute(mesh, bone, palmN)
    mesh.material = skin
    mesh.castShadow = true
    mesh.frustumCulled = false
    const edge = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide, toneMapped: false })
    edge.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  transformed += normalize(objectNormal) * 0.0014;')
    }
    const outline = new THREE.SkinnedMesh(mesh.geometry, edge)
    outline.bind(mesh.skeleton, mesh.bindMatrix)
    outline.frustumCulled = false
    mesh.parent.add(outline)

    const nailMat = new THREE.MeshPhysicalMaterial({ color: PALETTE.nail, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.25 })
    const back = palmN.clone().negate()

    // Fingers driven by the same solver as the typing hands.
    this.fingers = {}
    for (const name of ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']) {
      const isThumb = name === 'thumb'
      const names = isThumb
        ? ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']
        : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((p) => `${name}-${p}`)
      const bones = names.map(bone)
      bones.forEach((b) => (b.matrixAutoUpdate = false))
      const solver = makeFinger(bones, isThumb ? [0, 1, 2] : [1, 2, 3], palmN, isThumb ? { abd: 0.9, t1: [-0.5, 0.9], t2: [-0.2, 1.0] } : { abd: 0.4, t1: [-0.4, 1.5], t2: [0, 1.7] })
      addNail(bones[bones.length - 2], bones[bones.length - 1], back, isThumb ? 1.3 : name === 'pinky-finger' ? 0.82 : 1, mesh, nailMat)
      const tip = bone(isThumb ? 'thumb-tip' : `${name}-tip`).position.clone()
      const prox = bone(isThumb ? 'thumb-phalanx-proximal' : `${name}-phalanx-proximal`).position.clone()
      this.fingers[name] = { solver, tip, prox }
    }

    // Pinch point in model space, found by searching where both tips can actually meet
    // with this rig (tips end ~10 mm apart, i.e. the pads touch).
    const it = this.fingers['index-finger'].tip
    const tt = this.fingers.thumb.tip
    this.pinchPoint = it.clone().lerp(tt, 0.4).add(new THREE.Vector3(0, 0.02, 0))
    this.palmN = palmN

    // Knit sleeve running up off the top of the screen.
    const wrist = bone('wrist').position
    const prof = [
      [0.86, 0.075],
      [0.86, 0.046],
      [0.9, 0.0405],
      [0.97, 0.0402],
      [1.0, 0.046],
      [1.06, 0.12],
      [1.28, 0.9],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    const sleeveGeo = new THREE.LatheGeometry(prof, 48)
    sleeveGeo.scale(0.026, 1, 0.034)
    sleeveGeo.computeVertexNormals()
    const knit = knitTexture()
    const sleeve = new THREE.Mesh(sleeveGeo, new THREE.MeshStandardMaterial({ color: PALETTE.sleeve, map: knit, bumpMap: knit, bumpScale: 1.2, roughness: 0.95 }))
    sleeve.position.set(wrist.x, 0, wrist.z)
    sleeve.castShadow = true
    model.getObjectByName('Armature')?.add(sleeve) ?? model.add(sleeve)

    // Orientation: fingers point down the screen and tip into the page, palm facing the page,
    // so we see the back of the hand reaching in from the top.
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0))
    this.baseQuat = new THREE.Quaternion().setFromRotationMatrix(basis)
    this.model = model
    this.root.add(model)
    this.setGrip(0)
  }

  // grip: 0 = open, ready to pinch; 1 = pinching the page edge.
  setGrip(g) {
    const f = this.fingers
    if (!f) return
    const P = this.pinchPoint
    const n = this.palmN
    const tmp = new THREE.Vector3()
    // Index and thumb close onto the pinch point.
    f['index-finger'].solver.solve(tmp.copy(f['index-finger'].tip).addScaledVector(n, 0.012).lerp(P, g))
    const thumbOpen = f.thumb.tip.clone().add(f.thumb.tip.clone().sub(P).normalize().multiplyScalar(0.01))
    f.thumb.solver.solve(tmp.copy(thumbOpen).lerp(P, g))
    // The other fingers curl loosely, a little more as the pinch closes.
    const curl = 0.55 + 0.35 * g
    for (const name of ['middle-finger', 'ring-finger', 'pinky-finger']) {
      const { solver, tip, prox } = f[name]
      const curled = prox.clone().addScaledVector(n, 0.035).add(tip.clone().sub(prox).normalize().multiplyScalar(0.03))
      solver.solve(tip.clone().addScaledVector(n, 0.012).lerp(curled, curl))
    }
  }

  // Put the pinch point at screen position (x, y) in CSS px (y down), `z` px above the page.
  place(x, y, z, pitch = 0.5, roll = 0) {
    if (!this.model) return
    const q = this.quat
      .setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll))
      .multiply(this.baseQuat)
    this.root.quaternion.copy(q)
    this.root.scale.setScalar(this.scale)
    const p = this.pinchPoint.clone().multiplyScalar(this.scale).applyQuaternion(q)
    this.root.position.set(x - p.x, this.h - y - p.y, z - p.z)
  }

  show(v) {
    this.root.visible = v
    this.render()
  }

  render() {
    this.renderer.render(this.scene, this.camera)
  }

  // Pinch point → where the paper ball sits in the fist (world px).
  ballCentre(x, y, z, out = new THREE.Vector3()) {
    const R = this.ballRadius()
    return out.set(x, this.h - y - R * 0.35, Math.max(R * 1.05, z - R * 0.25))
  }

  ballRadius() {
    return 0.04 * this.scale
  }

  dispose() {
    this.sheet.dispose()
    this.renderer.dispose()
    this.env.dispose()
  }
}

export { lerp }
