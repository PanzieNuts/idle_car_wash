import {
  Box3,
  CanvasTexture,
  CurvePath,
  Group,
  InstancedMesh,
  LineCurve3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  QuadraticBezierCurve3,
  Vector3,
} from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { $scene } from '@google/model-viewer/lib/model-viewer-base.js'
import { lotExpansions, lotWidth, starterBayCount } from './progression'
import { events } from './events'

const assets = import.meta.glob('../../assets/cars/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
})
const vehicleUrls = Object.keys(assets)
  .sort()
  .map((key) => assets[key])
const modelCache = new Map()
const vehicleScale = 1.04
const clearance = 0.12
const maxTravelStep = 0.2
const eventQueueCapacity = 3
const queueSpacing = 6.5
const services = [
  { name: 'Wash', emoji: '🚿', day: 1, seconds: 20, supply: 'Car shampoo' },
  { name: 'Soaping', emoji: '🫧', day: 1, seconds: 15, supply: 'Car shampoo' },
  { name: 'Waxing', emoji: '✨', day: 7, seconds: 25, supply: 'Car wax' },
  { name: 'Oil change', emoji: '🛢️', day: 20, seconds: 40, supply: 'Engine oil' },
  { name: 'Detailing', emoji: '🧽', day: 26, seconds: 45, supply: 'Detailing supplies' },
  { name: 'Tire shine', emoji: '🛞', day: 35, seconds: 20, supply: 'Tire shine' },
  { name: 'Glass cleaning', emoji: '🪟', day: 40, seconds: 15, supply: 'Glass cleaner' },
  { name: 'Interior cleaning', emoji: '🧹', day: 46, seconds: 40, supply: 'Interior cleaner' },
  { name: 'Brake fluid', emoji: '🔧', day: 54, seconds: 35, supply: 'Brake fluid' },
  { name: 'Wheel cleaning', emoji: '🛞', day: 56, seconds: 25, supply: 'Wheel cleaner' },
  { name: 'Coolant', emoji: '❄️', day: 58, seconds: 30, supply: 'Coolant' },
  { name: 'Drying', emoji: '💨', day: 61, seconds: 15, supply: 'Microfiber towels' },
  { name: 'Degreasing', emoji: '🧴', day: 63, seconds: 25, supply: 'Degreaser' },
]
const washLaneZ = 16.1
const decoder = new DRACOLoader().setDecoderPath(import.meta.env.BASE_URL + 'draco/')
const loader = new GLTFLoader().setDRACOLoader(decoder)

const families = [
  'hatchback',
  'sedan',
  'SUV',
  'pickup',
  'sports car',
  'sports car',
  'sports car',
  'VIP luxury car',
  'VIP luxury car',
  'exotic car',
  'exotic car',
  'exotic car',
  'VIP luxury car',
]
const emptyStats = () => ({
  highway: 0,
  customers: 0,
  assistedServices: 0,
  byService: {},
  waiting: 0,
  washing: 0,
  washed: 0,
  payments: 0,
  automatedPayments: 0,
  reviewCount: 0,
  reviewScore: 0,
  byType: {},
  byBay: {},
  byEvent: {},
  eventActivations: {},
})

function getModel(index) {
  if (!modelCache.has(index)) {
    const pending = loader
      .loadAsync(vehicleUrls[index])
      .then(({ scene }) => {
        const bounds = new Box3().setFromObject(scene)
        const center = bounds.getCenter(new Vector3())
        scene.position.sub(new Vector3(center.x, bounds.min.y, center.z))
        const frame = new Group()
        frame.add(scene)
        return { frame, size: bounds.getSize(new Vector3()) }
      })
      .catch((error) => {
        modelCache.delete(index)
        throw error
      })
    modelCache.set(index, pending)
  }
  return modelCache.get(index)
}

function softShadowMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(32, 32, 8, 32, 32, 31)
  gradient.addColorStop(0, 'rgba(19,22,31,.58)')
  gradient.addColorStop(0.6, 'rgba(19,22,31,.35)')
  gradient.addColorStop(1, 'rgba(19,22,31,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 64, 64)
  return new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  })
}

const point = (x, z, y = 0.03) => new Vector3(x, y, z)

function roadPath(points, roundness = 1.6) {
  const path = new CurvePath()
  let from = points[0]
  for (let index = 1; index < points.length - 1; index++) {
    const at = points[index]
    const next = points[index + 1]
    const entry = at.clone().lerp(from, Math.min(0.32, roundness / at.distanceTo(from)))
    const exit = at.clone().lerp(next, Math.min(0.32, roundness / at.distanceTo(next)))
    path.add(new LineCurve3(from, entry))
    path.add(new QuadraticBezierCurve3(entry, at, exit))
    from = exit
  }
  path.add(new LineCurve3(from, points.at(-1)))
  return path
}

function gateArm(model, gate) {
  const root = model.getObjectByName(gate.replaceAll(' ', '_'))
  return root?.children.find((child) => child.name.startsWith('Barrier_Arm'))
}

function requiredCarTypes(objectives) {
  return ['hatchback', 'sedan', 'SUV', 'pickup'].flatMap((type, index) =>
    objectives.some((text) => text.toLowerCase().includes(type.toLowerCase())) ? [index] : [],
  )
}

function pickVehicle(day, objectives, appearances, event, customer, eventAppearance = 0) {
  const group = event ? events[event]?.models : null
  if (customer && group?.length && eventAppearance % 3 !== 2) {
    const featured = Math.floor(eventAppearance / 3) * 2 + eventAppearance % 3
    return group[featured % group.length]
  }
  const required = customer ? requiredCarTypes(objectives) : []
  if (required.length && appearances % 3 !== 2) return required[appearances % required.length]
  const regular = day >= 34 ? 4 : day >= 14 ? 3 : 2
  return appearances % regular
}

function sizeLot(scenery, stage) {
  const originals = new Map()
  if (!stage) return originals

  const fullWidth = lotWidth(lotExpansions.length)
  const removedWidth = fullWidth - lotWidth(stage)
  // Keep the west rack wall fixed at the starter lot's edge as new land is added east.
  const westShift = (fullWidth - lotWidth(0)) / 2
  const lastBay = stage + starterBayCount
  const leftBay = scenery.getObjectByName('Wash_Bay_' + lastBay)
  const preserveWestThrough = (leftBay?.position.x ?? -16.7) + 4
  const preserveEastFrom = 15.3
  function shiftAt(x) {
    const fraction = (x - preserveWestThrough) / (preserveEastFrom - preserveWestThrough)
    return westShift - removedWidth * Math.max(0, Math.min(1, fraction))
  }

  for (const node of scenery.children) {
    if (/^(?:Street(?:_|$)|Textured_grounds)/.test(node.name)) continue
    const original = { x: node.position.x, visible: node.visible }
    originals.set(node, original)

    const bay = /^(?:Wash_)?Bay_(\d+)(?:_|$)/.exec(node.name)
    const arrow = /^Traffic_direction_arrow(\d*)$/.exec(node.name)
    const arrowIndex = arrow ? Number(arrow[1] ?? 0) : -1
    const bayNumber = bay ? Number(bay[1]) : arrowIndex >= 0 && arrowIndex < 4 ? arrowIndex + 1 : 0
    if (bayNumber) {
      node.position.x += westShift
      if (bayNumber > lastBay) node.visible = false
      continue
    }

    if (/^(?:Paved_lot_surface|Raised_car_wash_lot|Paved_pedestrian_walkway|Far_road_curb|Continuous_rear_wall|Rear_wall_(?:cobalt_cornice|porcelain_cap|slate_base))$/.test(node.name)) {
      node.geometry.computeBoundingBox()
      const { min, max } = node.geometry.boundingBox
      const width = max.x - min.x
      original.scaleX = node.scale.x
      node.scale.x *= (width - removedWidth) / width
      node.position.x += westShift - removedWidth / 2
      continue
    }

    let anchor = node.position.x
    if (/^(?:Roadside_sign|CAR_WASH_sign)/.test(node.name)) anchor = 6.8
    if (arrow) {
      node.geometry.computeBoundingBox()
      const { min, max } = node.geometry.boundingBox
      anchor += (min.x + max.x) / 2
    }
    if (/^(?:Perimeter_fence_panel|Hedge_planter|Clipped_hedge_foliage)/.test(node.name)) {
      original.scaleX = node.scale.x
      node.scale.x *= 1 + shiftAt(anchor + 0.5) - shiftAt(anchor - 0.5)
    }
    node.position.x += shiftAt(anchor)
  }
  scenery.updateMatrixWorld(true)
  return originals
}

function createPlotOutlines(traffic) {
  const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const nextMaterial = new MeshBasicMaterial({ color: 0xffce47, toneMapped: false })
  const laterMaterial = new MeshBasicMaterial({
    color: 0xfff1c8,
    toneMapped: false,
    transparent: true,
    opacity: 0.62,
  })
  const outlines = []
  const transform = new Matrix4()
  // Paint the preview above the grass in the starter model without replacing the terrain.
  const stripeY = -0.365

  function outline(plot) {
    const across = Math.ceil(plot.width / 1.4)
    const along = Math.ceil(plot.depth / 1.4)
    const material = plot.next ? nextMaterial : laterMaterial
    const border = new InstancedMesh(geometry, material, 2 * across + (plot.next ? 2 : 1) * along)
    let index = 0
    for (const side of [-1, 1]) {
      const stepX = plot.width / across
      for (let i = 0; i < across; i++) {
        transform.makeScale(stepX * 0.65, 1, 0.19)
        transform.setPosition(
          plot.x - plot.width / 2 + (i + 0.5) * stepX,
          stripeY,
          plot.z + side * plot.depth / 2,
        )
        border.setMatrixAt(index++, transform)
      }
      if (side < 0 && !plot.next) continue
      const stepZ = plot.depth / along
      for (let i = 0; i < along; i++) {
        transform.makeScale(0.19, 1, stepZ * 0.65)
        transform.setPosition(
          plot.x + side * plot.width / 2,
          stripeY,
          plot.z - plot.depth / 2 + (i + 0.5) * stepZ,
        )
        border.setMatrixAt(index++, transform)
      }
    }
    border.instanceMatrix.needsUpdate = true
    traffic.add(border)
    outlines.push(border)
  }

  return {
    sync(plots = []) {
      if (!outlines.length) plots.forEach(outline)
      for (const border of outlines) border.visible = plots.length > 0
    },
    dispose() {
      for (const border of outlines) {
        traffic.remove(border)
        border.dispose()
      }
      geometry.dispose()
      nextMaterial.dispose()
      laterMaterial.dispose()
    },
  }
}

export function createTraffic(
  viewer,
  publish,
  { lotStage = 0, onPayment, takeStock, publishMarkers, publishGate } = {},
) {
  const world = viewer[$scene]
  const scenery = world?.target.children.find((child) =>
    child.getObjectByName('Entry_barrier_gate'),
  )
  if (!scenery) return null
  const originalLot = sizeLot(scenery, lotStage)
  const entryGate = scenery.getObjectByName('Entry_barrier_gate')
  const exitGate = scenery.getObjectByName('Exit_barrier_gate')

  const traffic = new Group()
  traffic.name = 'Road and customer traffic'
  world.target.add(traffic)
  const plotOutlines = createPlotOutlines(traffic)
  const entryArm = gateArm(scenery, 'Entry barrier gate')
  const exitArm = gateArm(scenery, 'Exit barrier gate')
  const entryBase = entryArm?.rotation.z ?? 0
  const exitBase = exitArm?.rotation.z ?? 0
  const shadowMaterial = softShadowMaterial()
  const shadowGeometry = new PlaneGeometry(3.1, 5.25)
  const cars = new Set()
  const candidate = new OBB()
  const heading = new Matrix4()
  const position = new Vector3()
  const direction = new Vector3()
  const markerPosition = new Vector3()
  const bays = []
  const fixtures = new Map()
  const bayLights = new Map()
  const lotLights = []
  let nightLight = 0

  scenery.traverse((object) => {
    const bay = /^Wash_Bay_(\d+)$/.exec(object.name)
    const wallLamp = /^(Rear|Side)_wall_lamp_diffuser/.exec(object.name)
    const reception = object.name === 'Reception_and_stock_room'
    if (!bay && !wallLamp && !reception) return

    const light = new PointLight(0xffdfaa, 0, bay ? 19 : 27)
    object.getWorldPosition(light.position)
    traffic.worldToLocal(light.position)
    if (bay) {
      light.position.add(new Vector3(0.48, 3.5, 1.6))
      bayLights.set(Number(bay[1]), light)
    } else {
      // Offset the emitters just inside the lot, ahead of the fixture housings.
      if (reception) light.position.add(new Vector3(0, 4, 4))
      else if (wallLamp?.[1] === 'Side') light.position.x += 0.45
      else light.position.z += 0.45
      lotLights.push(light)
    }
    light.visible = false
    traffic.add(light)
    object.traverse((fixture) => {
      const materials = Array.isArray(fixture.material) ? fixture.material : [fixture.material]
      for (const material of materials) {
        if (material?.emissive && material.emissive.getHex() !== 0)
          fixtures.set(material, material.emissiveIntensity)
      }
    })
  })
  let status = emptyStats()
  let rules = { day: 1, objectives: [], cashier: false }
  let entryX = 0
  let exitX = 0
  let cashierX = 0
  let cashierZ = 0
  let roadSerial = 0
  let customerSerial = 0
  let customerLoading = false
  let queue = null
  let party = null
  const staged = []
  let payment = null
  let crossing = null
  let nextArrival = 0
  let nextRoad = 0
  let meter = 0
  let active = true
  let generation = 0
  let frame = 0
  let previous = 0
  let markersVisible = false

  function setNightLighting(level) {
    nightLight = level
    for (const [material, originalIntensity] of fixtures) {
      material.emissiveIntensity = nightLight * Math.max(originalIntensity, 5)
    }
    for (const [number, light] of bayLights) {
      light.visible = nightLight > 0 && bays.some((bay) => bay.number === number)
      light.intensity = nightLight * 320
    }
    for (const light of lotLights) {
      light.visible = nightLight > 0
      light.intensity = nightLight * 235
    }
    world.queueRender()
  }

  function customerCount() {
    const activeCustomers = [...cars].filter(
      (car) => car.kind === 'customer' && car.phase !== 'exiting',
    ).length
    return activeCustomers + Number(customerLoading)
  }

  function updateHud() {
    publish({
      ...status,
      highway: [...cars].filter((car) => car.kind === 'road').length,
      customers: customerCount(),
      byService: { ...status.byService },
      waiting: [...cars].filter((car) => ['staged', 'queue', 'enter', 'request'].includes(car.phase)).length,
      washing: bays.filter((bay) => bay.car?.phase === 'wash').length,
      byType: { ...status.byType },
      byBay: { ...status.byBay },
      byEvent: { ...status.byEvent },
      eventActivations: { ...status.eventActivations },
      activeEvent: party?.id ?? staged[0]?.event ?? '',
      eventArrivalsLeft: (party?.remaining ?? 0) + staged.length,
    })
  }

  function makeCar({ frame, size }, index, kind) {
    const root = new Group()
    root.name = kind === 'road' ? 'Highway car' : 'Customer car'
    const body = frame.clone(true)
    // Keep wide and long models within the gate and bay approach.
    const scale = Math.min(vehicleScale, 2.48 / size.x, 5.25 / size.z)
    body.scale.setScalar(scale)
    root.add(body)
    const shade = new Mesh(shadowGeometry, shadowMaterial)
    shade.rotation.x = -Math.PI / 2
    shade.position.y = 0.013
    shade.scale.setScalar(scale * 1.07)
    root.add(shade)
    const wheels = []
    body.traverse((obj) => {
      if (/^(Left|Right)_(front|rear)_wheel(?:\d+)?$/i.test(obj.name)) wheels.push(obj)
    })
    return {
      footprint: new OBB(
        new Vector3(),
        new Vector3((size.x * scale) / 2 + clearance, 1, (size.z * scale) / 2 + clearance),
      ),
      root,
      wheels,
      kind,
      index,
      phase: '',
      timer: 0,
      serviceWait: 0,
      patience: 0,
      service: null,
      washElapsed: 0,
      motion: null,
      bay: null,
      event: '',
    }
  }

  function remove(car) {
    traffic.remove(car.root)
    cars.delete(car)
  }

  function drive(car, route, speed, phase, arrived, reverse = false, progress = 0) {
    const curve = roadPath(route)
    car.phase = phase
    car.motion = {
      curve,
      length: curve.getLength(),
      distance: progress * curve.getLength(),
      speed,
      reverse,
      arrived,
    }
  }

  function moveCar(car, distance) {
    const motion = car.motion
    const progress = Math.min(1, distance / motion.length)
    position.copy(motion.curve.getPointAt(progress))
    motion.curve.getTangentAt(progress, direction)
    const angle = Math.atan2(direction.x, direction.z) + (motion.reverse ? Math.PI : 0)
    const mergeLimit = exitX + 8
    if (car.phase === 'exiting' && !motion.merging && position.z >= 12.3) {
      // Enter the highway only when there is room to complete the turn.
      for (const other of cars) {
        if (
          other.kind === 'road' &&
          other.root.position.z === washLaneZ &&
          other.root.position.x > exitX - 10 &&
          other.root.position.x < mergeLimit
        )
          return false
      }
      motion.merging = true
    }
    if (
      car.kind === 'road' &&
      crossing?.motion?.merging &&
      position.z === washLaneZ &&
      car.root.position.x >= mergeLimit &&
      position.x < mergeLimit
    )
      return false
    candidate.center.set(position.x, 0, position.z)
    candidate.halfSize.copy(car.footprint.halfSize)
    candidate.rotation.setFromMatrix4(heading.makeRotationY(angle))
    for (const other of cars) {
      if (other !== car && candidate.intersectsOBB(other.footprint)) return false
    }
    car.footprint.copy(candidate)
    car.root.position.copy(position)
    car.root.rotation.y = angle
    const traveled = distance - motion.distance
    for (const wheel of car.wheels) wheel.rotateX((traveled * (motion.reverse ? -1 : 1)) / 0.24)
    motion.distance = distance
    return true
  }

  function spawn(car) {
    if (!moveCar(car, car.motion.distance)) return false
    traffic.add(car.root)
    cars.add(car)
    return true
  }

  function roadCar(progress = 0) {
    const serial = roadSerial++
    const index = pickVehicle(rules.day, [], serial, '', false)
    const version = generation
    getModel(index)
      .then((model) => {
        if (!active || version !== generation) return
        const car = makeCar(model, index, 'road')
        const lanes = [washLaneZ, 20.05, 24.35, 28.25]
        const lane = serial % lanes.length
        // Keep the inbound curb lane open for the event queue and the wash exit.
        const reserved = party || staged.length || queue?.event
        const laneZ = lane === 0 && reserved ? lanes[1] : lanes[lane]
        const direction = lane < 2 ? -1 : 1
        drive(
          car,
          [point(-direction * 76, laneZ, -0.223), point(direction * 76, laneZ, -0.223)],
          8.5 + (serial % 3) * 0.65,
          'passing',
          () => remove(car),
          false,
          progress,
        )
        spawn(car)
      })
      .catch(() => {})
  }

  function startEvent(id) {
    const event = events[id]
    if (!event || rules.day < event.day || rules.open === false || party || staged.length || !bays.length) return false
    party = { id, remaining: event.arrivals }
    status.eventActivations[id] = (status.eventActivations[id] ?? 0) + 1
    nextArrival = 0
    updateHud()
    return true
  }

  function entranceRoute(car, start) {
    drive(
      car,
      [
        start,
        point(entryX + 3.2, washLaneZ, -0.223),
        point(entryX, 14.1, -0.105),
        point(entryX, 11.7),
        point(entryX, 10.5),
      ],
      4.4,
      'enter',
      () => { car.phase = 'queue' },
    )
  }

  function stageEventCar(car) {
    const head = exitX + 11
    const tail = staged.at(-1)
    const x = tail ? Math.max(head, tail.root.position.x + queueSpacing) : head
    drive(car, [point(x, washLaneZ, -0.223), point(x - 1, washLaneZ, -0.223)], 3.5, 'staged', () => {})
    if (!spawn(car)) return false
    car.motion = null
    staged.push(car)
    return true
  }

  function advanceEventQueue() {
    const head = exitX + 11
    for (const [index, car] of staged.entries()) {
      const target = head + index * queueSpacing
      if (car.motion || car.root.position.x <= target + 0.05) continue
      drive(car, [car.root.position.clone(), point(target, washLaneZ, -0.223)], 3.5, 'staged', () => {})
    }
  }

  function arrive() {
    customerLoading = true
    const serial = customerSerial++
    const version = generation
    const batch = party
    const event = batch?.id ?? ''
    const appearance = batch ? events[batch.id].arrivals - batch.remaining : 0
    const index = pickVehicle(rules.day, rules.objectives, serial, event, true, appearance)
    getModel(index)
      .then((model) => {
        if (!active || version !== generation || rules.open === false) return
        const car = makeCar(model, index, 'customer')
        car.event = event
        car.id = serial
        const available = services.filter(
          (service) =>
            service.day <= rules.day &&
            (!rules.supplies || rules.supplies.includes(service.supply)),
        )
        car.service = available[Math.floor(Math.random() * available.length)] ?? services[0]
        car.patience = 18 + Math.floor(Math.random() * 13)

        if (batch) {
          if (stageEventCar(car) && --batch.remaining === 0) party = null
          return
        }
        entranceRoute(car, point(entryX + 24, washLaneZ, -0.223))
        if (spawn(car)) queue = car
      })
      .catch(() => {})
      .finally(() => {
        if (version === generation) customerLoading = false
      })
  }

  function sendToBay(car, bay) {
    crossing = car
    queue = null
    bay.car = car
    car.bay = bay
    drive(
      car,
      [car.root.position.clone(), point(entryX, 5.3), point(bay.x, 4.2), point(bay.x, bay.z)],
      3.2,
      'approaching bay',
      () => {
        crossing = null
        car.phase = 'request'
        car.timer = car.patience
        updateHud()
      },
    )
  }

  function applyService(id, attendant = -1) {
    const car = bays.find((bay) => bay.car?.id === id)?.car
    if (!car || car.phase !== 'request' || car.timer <= 0) return false
    if (takeStock && !takeStock(car.service.supply)) return false
    car.phase = 'wash'
    car.attendant = attendant
    car.timer = car.service.seconds
    updateMarkers()
    updateHud()
    return true
  }

  function updateMarkers() {
    if (!publishMarkers && !publishGate) return
    const markers = []
    const camera = world.getCamera()
    if (publishGate) {
      traffic.localToWorld(markerPosition.set(entryX, 2.4, 12.25)).project(camera)
      const { x, y, z } = markerPosition
      publishGate(
        Math.abs(x) <= 1 && Math.abs(y) <= 1 && z >= -1 && z <= 1
          ? { x: (x + 1) * 50, y: (1 - y) * 50 }
          : null,
      )
    }
    for (const car of [...bays.map((bay) => bay.car), payment, queue, ...staged]) {
      if (!car) continue
      const vehicle = car.event && events[car.event]?.models.includes(car.index)
        ? families[car.index]
        : undefined
      const service = car.phase === 'request' || car.phase === 'wash'
      if (!service && car.phase !== 'payment' && !vehicle) continue
      car.root.localToWorld(markerPosition.set(0, 3, 0)).project(camera)
      const { x, y, z } = markerPosition
      if (Math.abs(x) > 1 || Math.abs(y) > 1 || z < -1 || z > 1) continue
      const anchor = { id: car.id, x: (x + 1) * 50, y: (1 - y) * 50 }
      if (car.phase === 'payment') {
        markers.push({ ...anchor, kind: 'payment' })
        continue
      }
      if (!service) {
        markers.push({ ...anchor, kind: 'event', vehicle })
        continue
      }
      const running = car.phase === 'wash'
      markers.push({
        ...anchor,
        kind: 'service',
        vehicle,
        name: car.service.name,
        emoji: car.service.emoji,
        supply: car.service.supply,
        seconds: Math.ceil(car.timer),
        fraction: car.timer / (running ? car.service.seconds : car.patience),
        running,
      })
    }
    if (markers.length || markersVisible) publishMarkers?.(markers)
    markersVisible = markers.length > 0
  }

  function recordReview(score) {
    status.reviewCount++
    status.reviewScore += (score - status.reviewScore) / status.reviewCount
  }

  function finishWash(car) {
    status.washed++
    if (car.attendant >= 0) status.assistedServices++
    const service = car.service.name
    status.byService[service] = (status.byService[service] ?? 0) + 1
    // The normal drive to the bay and a standard wash both have a grace period.
    const waitScore = Math.max(0, 100 - Math.max(0, car.serviceWait - 16) * 4)
    const washScore = Math.max(0, 100 - Math.max(0, car.washElapsed - car.service.seconds) * 5)
    recordReview(waitScore * 0.7 + washScore * 0.3)
    const category = families[car.index]
    status.byType[category] = (status.byType[category] ?? 0) + 1
    status.byBay[car.bay.number] = (status.byBay[car.bay.number] ?? 0) + 1
    if (car.event) status.byEvent[car.event] = (status.byEvent[car.event] ?? 0) + 1
    car.phase = 'washed'
    updateHud()
  }

  function toCashier(car, needsPayment = true) {
    crossing = car
    if (needsPayment) payment = car
    const bay = car.bay
    const turnX = bay.x - 1.25
    drive(
      car,
      [car.root.position.clone(), point(bay.x, 1.8), point(bay.x - 0.35, 3.4), point(turnX, 4.6)],
      2.65,
      'backing out',
      () => {
        bay.car = null
        drive(
          car,
          [
            car.root.position.clone(),
            point(bay.x + 1.1, 5.3),
            point(cashierX - 1.8, 5.9),
            point(cashierX, cashierZ),
          ],
          3.2,
          'reception',
          () => {
            if (!needsPayment) {
              leave(car)
              return
            }
            crossing = null
            car.phase = 'payment'
            car.timer = rules.cashierSeconds ?? 5
            updateHud()
          },
        )
      },
      true,
    )
  }

  function collect() {
    if (payment?.phase !== 'payment') return false
    status.payments++
    if (rules.cashier) status.automatedPayments++
    payment.phase = 'paid'
    onPayment?.()
    updateMarkers()
    updateHud()
    return true
  }

  function leave(car) {
    crossing = car
    drive(
      car,
      [
        car.root.position.clone(),
        point(exitX, 8.8),
        point(exitX, 11.4),
        point(exitX, 13.2, -0.105),
        point(exitX - 1.8, washLaneZ, -0.223),
        point(exitX - 22, washLaneZ, -0.223),
        point(-76, washLaneZ, -0.223),
      ],
      4.3,
      'exiting',
      () => {
        remove(car)
      },
    )
    payment = null
  }

  function swingGates(dt) {
    const blend = Math.min(1, dt * 7)
    for (const [arm, base, x] of [
      [entryArm, entryBase, entryX],
      [exitArm, exitBase, exitX],
    ]) {
      if (!arm) continue
      const open = [...cars].some(
        (car) =>
          car.kind === 'customer' &&
          Math.abs(car.root.position.z - 12.25) < 2.75 &&
          Math.abs(car.root.position.x - x) < 1.65,
      )
      const angle = base + (open ? 1.38 : 0)
      arm.rotation.z += (angle - arm.rotation.z) * blend
    }
  }

  function tick(now) {
    if (!active) return
    frame = requestAnimationFrame(tick)
    const dt = Math.min(0.25, previous ? (now - previous) / 1000 : 0)
    previous = now
    if (dt === 0 || document.hidden) return

    for (const car of cars) {
      car.root.userData.phase = car.phase
      if (['staged', 'enter', 'queue', 'approaching bay'].includes(car.phase))
        car.serviceWait += dt
      if (car.motion) {
        const motion = car.motion
        const target = Math.min(motion.length, motion.distance + motion.speed * dt)
        while (motion.distance < target) {
          const next = Math.min(target, motion.distance + maxTravelStep)
          if (!moveCar(car, next)) break
        }
        if (car.phase === 'exiting' && car.root.position.x < exitX - 7 && crossing === car)
          crossing = null
        if (motion.distance >= motion.length) {
          car.motion = null
          motion.arrived()
        }
      } else if (car.phase === 'request') {
        car.serviceWait += Math.min(dt, car.timer)
        car.timer = Math.max(0, car.timer - dt)
        if (car.timer > 0 && rules.washerDelays?.length) {
          const waited = car.patience - car.timer
          const attendant = rules.washerDelays.findIndex(
            (delay, index) =>
              waited >= delay &&
              !bays.some((bay) => bay.car?.phase === 'wash' && bay.car.attendant === index),
          )
          if (attendant >= 0) applyService(car.id, attendant)
        }
        if (car.timer === 0) {
          car.phase = 'expired'
          recordReview(0)
        }
      } else if (car.phase === 'wash') {
        car.washElapsed += Math.min(dt, car.timer)
        car.timer -= dt
        if (car.timer <= 0) finishWash(car)
      } else if (car.phase === 'payment' && rules.cashier) {
        car.timer -= dt
        if (car.timer <= 0) collect()
      }
    }

    if (!crossing) {
      const complete = bays.find((bay) => bay.car?.phase === 'washed')
      const expired = bays.find((bay) => bay.car?.phase === 'expired')
      const open = bays.find((bay) => !bay.car)
      if (payment?.phase === 'paid') leave(payment)
      else if (complete && !payment && queue?.phase !== 'enter') toCashier(complete.car)
      else if (expired && !payment && queue?.phase !== 'enter') toCashier(expired.car, false)
      else if (queue?.phase === 'queue' && open) sendToBay(queue, open)
      else if (!queue && staged.length) {
        queue = staged.shift()
        entranceRoute(queue, queue.root.position.clone())
      }
    }
    advanceEventQueue()

    nextRoad -= dt
    if (nextRoad <= 0) {
      roadCar()
      nextRoad = 2.8
    }
    const hasArrivalSpace = party
      ? staged.length < eventQueueCapacity
      : !staged.length && !queue && !crossing
    if (rules.open !== false && !customerLoading && hasArrivalSpace) {
      nextArrival -= dt
      if (nextArrival <= 0) {
        arrive()
        nextArrival = party ? 1.25 : 2.5 + Math.random() * 6
      }
    }
    updateMarkers()
    swingGates(dt)
    meter += dt
    if (meter > 0.4) {
      meter = 0
      updateHud()
    }
    world.queueRender()
  }

  function configure(options) {
    plotOutlines.sync(options.plotPreviews)
    const dayChanged = options.day !== rules.day
    rules = options
    if (!dayChanged && bays.length) {
      syncBuildings(options.buildings)
      return
    }
    generation++
    for (const car of cars) remove(car)
    queue = payment = crossing = null
    staged.length = 0
    customerLoading = false
    const prior = options.resumeStats
    party = prior?.activeEvent && prior.eventArrivalsLeft > 0
      ? { id: prior.activeEvent, remaining: prior.eventArrivalsLeft }
      : null
    status = prior
      ? {
          ...prior,
          byService: { ...prior.byService },
          byType: { ...prior.byType },
          byBay: { ...prior.byBay },
          byEvent: { ...prior.byEvent },
          eventActivations: { ...prior.eventActivations },
        }
      : emptyStats()
    customerSerial = 0
    roadSerial = 0
    const starter = lotStage === 0
    entryX = entryGate ? entryGate.position.x + 2.12 : -8.12
    exitX = exitGate ? exitGate.position.x - (starter ? 2.13 : 2.18) : 8.82
    const reception = scenery.getObjectByName('Reception_and_stock_room')
    cashierX = reception ? reception.position.x - 1.6 : starter ? 6.55 : 18.6
    cashierZ = reception ? reception.position.z + 7.94 : 3.95
    bays.length = 0
    const unlocked = options.day >= 51 ? 4 : options.day >= 31 ? 3 : options.day >= 16 ? 2 : 1
    const layout =
      options.buildings ??
      Array.from({ length: unlocked }, (_, i) => ({
        node: 'Wash_Bay_' + (i + 1),
        bay: i + 1,
        installed: true,
      }))
    syncBuildings(layout)
    nextRoad = 3
    nextArrival = 0.6 + Math.random() * 1.8
    for (const progress of [0.41, 0.52, 0.46, 0.57, 0.55, 0.38]) roadCar(progress)
    updateHud()
  }

  function syncBuildings(buildings) {
    if (!buildings) return
    for (const { node: name, bay, installed } of buildings) {
      const node = scenery.getObjectByName(name)
      if (!node) continue
      const available = installed && (!bay || bay <= starterBayCount + lotStage)
      node.visible = available
      if (bay && available && !bays.some((item) => item.number === bay)) {
        bays.push({ number: bay, x: node.position.x + 0.48, z: node.position.z + 0.5, car: null })
      }
    }
    setNightLighting(nightLight)
  }

  frame = requestAnimationFrame(tick)
  return {
    configure,
    startEvent,
    collect,
    customerCount,
    applyService,
    setNightLighting,
    dispose() {
      active = false
      cancelAnimationFrame(frame)
      if (entryArm) entryArm.rotation.z = entryBase
      if (exitArm) exitArm.rotation.z = exitBase
      for (const [material, intensity] of fixtures) material.emissiveIntensity = intensity
      publishMarkers?.([])
      publishGate?.(null)
      for (const [node, original] of originalLot) {
        node.position.x = original.x
        if (original.scaleX !== undefined) node.scale.x = original.scaleX
        node.visible = original.visible
      }
      plotOutlines.dispose()
      world.target.remove(traffic)
      shadowMaterial.map.dispose()
      shadowMaterial.dispose()
      shadowGeometry.dispose()
      world.queueRender()
    },
  }
}
