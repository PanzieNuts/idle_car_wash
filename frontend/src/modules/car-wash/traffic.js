import {
  Box3,
  CanvasTexture,
  CurvePath,
  Group,
  LineCurve3,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  QuadraticBezierCurve3,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { $scene } from '@google/model-viewer/lib/model-viewer-base.js'

const assets = import.meta.glob('../../assets/cars/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
})
const vehicleUrls = Object.keys(assets)
  .sort()
  .map((key) => assets[key])
const modelCache = new Map()
const decoder = new DRACOLoader().setDecoderPath(import.meta.env.BASE_URL + 'draco/')
const loader = new GLTFLoader().setDRACOLoader(decoder)

const events = {
  rush: { day: 5, models: [] },
  rain: { day: 39, models: [] },
  club: { day: 60, models: [4, 5, 6] },
  vip: { day: 76, models: [7, 8, 12] },
  convention: { day: 84, models: [9, 10, 11] },
}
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
  waiting: 0,
  washing: 0,
  washed: 0,
  payments: 0,
  automatedPayments: 0,
  paymentDue: false,
  byType: {},
  byBay: {},
  byEvent: {},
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
        return frame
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

function pickVehicle(day, objectives, appearances, event, customer) {
  const group = event ? events[event]?.models : null
  if (customer && group?.length && appearances % 3 === 1) {
    return group[Math.floor(appearances / 3) % group.length]
  }
  const required = customer ? requiredCarTypes(objectives) : []
  if (required.length && appearances % 3 !== 2) return required[appearances % required.length]
  const regular = day >= 34 ? 4 : day >= 14 ? 3 : 2
  return appearances % regular
}

export function createTraffic(viewer, publish) {
  const world = viewer[$scene]
  const scenery = world?.target.children.find((child) =>
    child.getObjectByName('Entry_barrier_gate'),
  )
  if (!scenery) return null

  const traffic = new Group()
  traffic.name = 'Road and customer traffic'
  world.target.add(traffic)
  const entryArm = gateArm(scenery, 'Entry barrier gate')
  const exitArm = gateArm(scenery, 'Exit barrier gate')
  const entryBase = entryArm?.rotation.z ?? 0
  const exitBase = exitArm?.rotation.z ?? 0
  const shadowMaterial = softShadowMaterial()
  const shadowGeometry = new PlaneGeometry(3.1, 5.25)
  const cars = new Set()
  const bays = []
  let status = emptyStats()
  let rules = { day: 1, objectives: [], event: '', cashier: false }
  let entryX = 0
  let exitX = 0
  let cashierX = 0
  let cashierZ = 0
  let roadSerial = 0
  let customerSerial = 0
  let customerLoading = false
  let queue = null
  let payment = null
  let crossing = null
  let nextArrival = 0
  let nextRoad = 0
  let meter = 0
  let active = true
  let generation = 0
  let frame = 0
  let previous = 0

  function updateHud() {
    publish({
      ...status,
      highway: [...cars].filter((car) => car.kind === 'road').length,
      waiting: [...cars].filter((car) => car.phase === 'queue' || car.phase === 'enter').length,
      washing: bays.filter((bay) => bay.car?.phase === 'wash').length,
      paymentDue: payment?.phase === 'payment',
      byType: { ...status.byType },
      byBay: { ...status.byBay },
      byEvent: { ...status.byEvent },
    })
  }

  function makeCar(model, index, kind) {
    const root = new Group()
    root.name = kind === 'road' ? 'Highway car' : 'Customer car'
    const body = model.clone(true)
    body.scale.setScalar(0.73)
    root.add(body)
    const shade = new Mesh(shadowGeometry, shadowMaterial)
    shade.rotation.x = -Math.PI / 2
    shade.position.y = 0.013
    shade.scale.setScalar(0.78)
    root.add(shade)
    const wheels = []
    body.traverse((obj) => {
      if (/^(Left|Right)_(front|rear)_wheel(?:\d+)?$/i.test(obj.name)) wheels.push(obj)
    })
    traffic.add(root)
    const car = {
      root,
      wheels,
      kind,
      index,
      phase: '',
      timer: 0,
      motion: null,
      bay: null,
      event: '',
    }
    cars.add(car)
    return car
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
    paintCar(car, 0)
  }

  function paintCar(car, dt) {
    const motion = car.motion
    if (!motion) return
    const progress = Math.min(1, motion.distance / motion.length)
    car.root.position.copy(motion.curve.getPointAt(progress))
    const direction = motion.curve.getTangentAt(progress)
    car.root.rotation.y = Math.atan2(direction.x, direction.z) + (motion.reverse ? Math.PI : 0)
    for (const wheel of car.wheels)
      wheel.rotateX((dt * motion.speed * (motion.reverse ? -1 : 1)) / 0.24)
  }

  function roadCar(progress = 0) {
    const serial = roadSerial++
    const index = pickVehicle(rules.day, [], serial, '', false)
    const version = generation
    getModel(index)
      .then((model) => {
        if (!active || version !== generation) return
        const car = makeCar(model, index, 'road')
        const lanes = [16.1, 20.05, 24.35, 28.25]
        const lane = serial % lanes.length
        const direction = lane < 2 ? -1 : 1
        drive(
          car,
          [point(-direction * 76, lanes[lane], -0.223), point(direction * 76, lanes[lane], -0.223)],
          8.5 + (serial % 3) * 0.65,
          'passing',
          () => remove(car),
          false,
          progress,
        )
      })
      .catch(() => {})
  }

  function arrive() {
    customerLoading = true
    const serial = customerSerial++
    const version = generation
    const event = rules.event
    const index = pickVehicle(rules.day, rules.objectives, serial, event, true)
    getModel(index)
      .then((model) => {
        if (!active || version !== generation) return
        const car = makeCar(model, index, 'customer')
        car.event = event
        queue = car
        drive(
          car,
          [
            point(entryX + 24, 16.1, -0.223),
            point(entryX + 3.2, 16.1, -0.223),
            point(entryX, 14.1, -0.105),
            point(entryX, 11.7),
            point(entryX, 8.8),
          ],
          4.4,
          'enter',
          () => {
            car.phase = 'queue'
          },
        )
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
      [car.root.position.clone(), point(entryX, 5.3), point(bay.x, 3.4), point(bay.x, bay.z)],
      3.2,
      'approaching bay',
      () => {
        crossing = null
        car.phase = 'wash'
        car.timer = 20
        updateHud()
      },
    )
  }

  function finishWash(car) {
    status.washed++
    const category = families[car.index]
    status.byType[category] = (status.byType[category] ?? 0) + 1
    status.byBay[car.bay.number] = (status.byBay[car.bay.number] ?? 0) + 1
    if (car.event) status.byEvent[car.event] = (status.byEvent[car.event] ?? 0) + 1
    car.phase = 'washed'
    updateHud()
  }

  function toCashier(car) {
    crossing = car
    payment = car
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
            crossing = null
            car.phase = 'payment'
            car.timer = 5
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
        point(exitX - 1.8, 16.1, -0.223),
        point(exitX - 22, 16.1, -0.223),
        point(-76, 16.1, -0.223),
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
    if (dt === 0) return

    for (const car of cars) {
      car.root.userData.phase = car.phase
      if (car.motion) {
        const motion = car.motion
        motion.distance += motion.speed * dt
        paintCar(car, dt)
        if (car.phase === 'exiting' && car.root.position.z > 15.8 && crossing === car)
          crossing = null
        if (motion.distance >= motion.length) {
          car.motion = null
          motion.arrived()
        }
      } else if (car.phase === 'wash') {
        car.timer -= dt
        if (car.timer <= 0) finishWash(car)
      } else if (car.phase === 'payment' && rules.cashier) {
        car.timer -= dt
        if (car.timer <= 0) collect()
      }
    }

    if (!crossing) {
      const complete = bays.find((bay) => bay.car?.phase === 'washed')
      const open = bays.find((bay) => !bay.car)
      if (payment?.phase === 'paid') leave(payment)
      else if (complete && !payment && queue?.phase !== 'enter') toCashier(complete.car)
      else if (queue?.phase === 'queue' && open) sendToBay(queue, open)
    }

    nextRoad -= dt
    if (nextRoad <= 0) {
      roadCar()
      nextRoad = 2.8
    }
    nextArrival -= dt
    if (nextArrival <= 0 && !queue && !customerLoading && !crossing) {
      arrive()
      nextArrival = rules.event ? 3.2 : 5
    }
    swingGates(dt)
    meter += dt
    if (meter > 0.4) {
      meter = 0
      updateHud()
    }
    world.queueRender()
  }

  function configure(options) {
    const dayChanged = options.day !== rules.day
    rules = { ...options, event: events[options.event]?.day <= options.day ? options.event : '' }
    if (!dayChanged && bays.length) return
    generation++
    for (const car of cars) remove(car)
    queue = payment = crossing = null
    customerLoading = false
    status = emptyStats()
    customerSerial = roadSerial = 0
    const starter =
      !!scenery.getObjectByName('Wash_Bay_1') && !scenery.getObjectByName('Wash_Bay_2')
    entryX = starter ? -8.12 : -17.58
    exitX = starter ? 8.82 : 15.52
    cashierX = starter ? 6.55 : 18.6
    cashierZ = 3.95
    bays.length = 0
    const unlocked = options.day >= 51 ? 4 : options.day >= 31 ? 3 : options.day >= 16 ? 2 : 1
    for (let i = 0; i < unlocked; i++) {
      const node = scenery.getObjectByName('Wash_Bay_' + (i + 1))
      if (node)
        bays.push({ number: i + 1, x: node.position.x + 0.48, z: node.position.z + 0.5, car: null })
    }
    nextRoad = 3
    nextArrival = 0.6
    for (const progress of [0.41, 0.52, 0.46, 0.57, 0.55, 0.38]) roadCar(progress)
    updateHud()
  }

  frame = requestAnimationFrame(tick)
  return {
    configure,
    collect,
    dispose() {
      active = false
      cancelAnimationFrame(frame)
      if (entryArm) entryArm.rotation.z = entryBase
      if (exitArm) exitArm.rotation.z = exitBase
      world.target.remove(traffic)
      shadowMaterial.map.dispose()
      shadowMaterial.dispose()
      shadowGeometry.dispose()
      world.queueRender()
    },
  }
}
