import * as T from 'three'
import { charred, hour, props, state, visible } from './world.mjs'
import { buildLandscape } from './landscape.mjs'
import { depth, rise, vertical } from './terrain.mjs'

export function createOutdoors(canvas, context, art, paintActor) {
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const view = new T.OrthographicCamera(-1, 1, 1, -1, 1, 14000)
  const pitch = Math.asin(1 / depth)
  view.rotation.x = -pitch
  const textures = new Map()
  function texture(name) {
    if (!textures.has(name)) {
      const map = new T.Texture(art[name])
      map.colorSpace = T.SRGBColorSpace
      map.needsUpdate = true
      textures.set(name, map)
    }
    return textures.get(name)
  }
  const sky = texture('sky')
  scene.background = sky
  const sun = new T.DirectionalLight(0xffecc4)
  const ambient = new T.HemisphereLight(0xfff9ef, 0xffe9df)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 1.7
  sun.shadow.bias = -.00025
  sun.shadow.radius = 2.5
  scene.add(ambient, sun, sun.target)
  const flow = buildLandscape(scene, art, texture)

  const shade = document.createElement('canvas')
  shade.width = shade.height = 96
  const ink = shade.getContext('2d')
  const feather = ink.createRadialGradient(48, 48, 0, 48, 48, 48)
  feather.addColorStop(0, '#211225d0')
  feather.addColorStop(1, '#21122500')
  ink.fillStyle = feather
  ink.fillRect(0, 0, 96, 96)
  const shadowInk = new T.SpriteMaterial({ map: new T.CanvasTexture(shade), depthWrite: false })

  // Standing cutouts use the same depth buffer and sun as the ground.
  // Only the animated actors need a small, mutable texture.
  const quad = new T.PlaneGeometry(1, 1).translate(0, .5, 0)
  const actors = []
  const { player } = state
  for (const p of [...props, player]) {
    const animated = p === player || p.patrol
    const w = animated ? 184 : p.width
    const h = animated ? 212 : w * art[p.art].height / art[p.art].width
    let brush, map
    if (animated) {
      const sheet = document.createElement('canvas')
      sheet.width = w * 2
      sheet.height = h * 2
      brush = sheet.getContext('2d')
      brush.setTransform(2, 0, 0, 2, w, 2 * (h - 8))
      map = new T.CanvasTexture(sheet)
      map.colorSpace = T.SRGBColorSpace
      map.generateMipmaps = false
      map.minFilter = T.LinearFilter
    } else map = texture(p.art)
    const material = new T.MeshLambertMaterial({ map, alphaTest: .25, side: T.DoubleSide })
    const mesh = new T.Mesh(quad, material)
    mesh.scale.set(w, h * vertical, 1)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    let contact
    if (animated) {
      contact = new T.Sprite(shadowInk)
      const span = p === player ? 108 : p.width * 1.32
      contact.scale.set(span, Math.min(63, span * .36), 1)
      scene.add(contact)
    }
    actors.push({ p, mesh, brush, w, h, contact })
  }

  function resize() {
    renderer.setPixelRatio(Math.min(1.75, devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight, false)
    const aspect = innerWidth / innerHeight / (art.sky.width / art.sky.height)
    sky.repeat.set(Math.min(1, aspect), Math.min(1, 1 / aspect))
  }
  function draw(camera, time) {
    const { x, y, scale } = camera
    const halfW = innerWidth / (2 * scale), halfH = innerHeight / (2 * scale)
    view.left = -halfW
    view.right = halfW
    view.top = halfH
    view.bottom = -halfH
    view.position.set(x, 6200 * Math.sin(pitch), y * depth + 6200 * Math.cos(pitch))
    view.updateProjectionMatrix()
    sky.offset.set((1 - sky.repeat.x) * (.41 + x / 11000), (1 - sky.repeat.y) * .62)
    const daylight = T.MathUtils.clamp(Math.sin((hour() - 6) * Math.PI / 12) * 3, 0, 1)
    ambient.intensity = 2.24 + daylight * .45
    sun.intensity = .55 + daylight * 1.14
    // Snap the shadow volume to world units so it stays steady as the camera pans.
    const radius = Math.max(1800, Math.ceil(halfW / 500) * 500 + 500)
    const shadow = sun.shadow.camera
    if (shadow.right !== radius) {
      Object.assign(shadow, { left: -radius, right: radius, top: radius, bottom: -radius, far: 16000 })
      shadow.updateProjectionMatrix()
    }
    sun.target.position.set(Math.round(x / 400) * 400, 0, -450)
    sun.position.copy(sun.target.position).addScaledVector(
      new T.Vector3(-.75 * Math.cos((hour() - 6) * Math.PI / 12), 1, -.37), 6500)
    flow(time)
    for (const { p, mesh, brush, w, h, contact } of actors) {
      const lift = rise(p.x, p.y)
      const base = p.y - lift
      mesh.visible = visible(p) && Math.abs(p.x - x) < halfW + w + 540 &&
        base > y - halfH - 420 && base - h < y + halfH + 200
      if (contact) contact.visible = mesh.visible
      if (!mesh.visible) continue
      if (contact) contact.position.set(p.x, (lift + 5) * vertical, (p.y + 5) * depth)
      const z = p.sortY ?? p.y
      const jump = p === player ? 384 * player.jump * (1 - player.jump) : 0
      mesh.position.set(p.x, (lift + z - p.y + jump - (brush ? 8 : 0)) * vertical, z * depth)
      if (brush) {
        brush.clearRect(-w / 2, 8 - h, w, h)
        paintActor(brush, p, time)
        mesh.material.map.needsUpdate = true
      }
      const obscures = p !== player && p.y > player.y && base - h < player.y - rise(player.x, player.y) &&
        Math.abs(p.x - player.x) < p.width * .46 && h > 115
      if (mesh.material.transparent !== obscures) {
        mesh.material.transparent = obscures
        mesh.material.depthWrite = !obscures
        mesh.material.opacity = obscures ? .45 : 1
        mesh.material.needsUpdate = true
      }
      if (p.art === 'hydrangea-pot') {
        mesh.scale.y = h * vertical * (charred(p) ? .76 : 1)
        mesh.material.color.set(charred(p) ? 0x916944 : 0xffffff)
      }
    }
    renderer.render(scene, view)
  }
  return { draw, resize }
}
