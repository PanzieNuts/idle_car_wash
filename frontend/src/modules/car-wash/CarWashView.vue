<template>
  <main class="wash-lot">
    <model-viewer
      ref="viewer"
      :src="activeLot"
      :poster="starter ? undefined : posterUrl"
      class="wash-viewer"
      :class="{ dragging, 'vibrant-colors': colorMode === 'vibrant' }"
      :camera-orbit="orbit"
      :camera-target="target"
      :field-of-view="fov + 'deg'"
      :min-camera-orbit="yaw + 'deg ' + minPitch + 'deg ' + minDistance + 'm'"
      :max-camera-orbit="yaw + 'deg ' + maxPitch + 'deg ' + overviewDistance + 'm'"
      animation-name="Facility unlock preview"
      interpolation-decay="22"
      shadow-intensity="0.7"
      :tone-mapping="colorMode === 'vibrant' ? 'aces' : 'agx'"
      :exposure="colorMode === 'vibrant' ? 0.94 : 0.86"
      interaction-prompt="none"
      touch-action="none"
      tabindex="0"
      alt="Car wash overview. Drag to pan, scroll to zoom, or Shift-drag to tilt."
      @load="ready"
      @error="status = 'error'"
      @pointerdown="pointerDown"
      @pointermove="pointerMove"
      @pointerup="pointerEnd"
      @pointercancel="pointerEnd"
      @lostpointercapture="pointerEnd"
      @wheel.prevent="wheel"
      @contextmenu.prevent
      @keydown="key"
    ></model-viewer>

    <CarWashHud
      v-model:day="day"
      v-model:color-mode="colorMode"
      v-model:traffic-event="trafficEvent"
      v-model:cashier="cashier"
      :traffic="trafficStats"
      @collect-payment="traffic?.collect()"
      @reset-camera="resetView"
    />

    <div v-if="status === 'ready'" class="camera-tools" aria-label="Camera controls">
      <button type="button" aria-label="Zoom out" @click="zoom(1.19)">−</button>
      <button type="button" aria-label="Zoom in" @click="zoom(1 / 1.19)">+</button>
      <button type="button" :aria-pressed="pitch > defaultPitch" @click="toggleTilt">
        Front tilt
      </button>
      <button type="button" @click="resetView">Reset view</button>
    </div>
    <p v-else class="scene-status" role="status">
      {{ status === 'error' ? 'The car wash layout could not load.' : 'Loading the car wash…' }}
    </p>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { ModelViewerElement } from '@/shared/configuration/model-viewer'
import '@/shared/configuration/model-viewer'
import posterUrl from '@/assets/car-wash-lot-poster.jpg?url'
import expandedLot from '@/assets/Car Wash Lot.glb?url'
import starterLot from '@/assets/Car Wash Starter Lot.glb?url'
import CarWashHud from './CarWashHud.vue'
import { progression } from './progression'
import { createTraffic, type Traffic, type TrafficEvent, type TrafficStats } from './traffic.js'

const viewer = ref<ModelViewerElement | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const day = ref(1)
// Switch sites on the first construction-preview day so Bay 2 has room for its footprint.
const starter = computed(() => day.value < 15)
const activeLot = computed(() => (starter.value ? starterLot : expandedLot))
const colorMode = ref<'vibrant' | 'soft'>('vibrant')
const trafficEvent = ref<TrafficEvent>('')
const cashier = ref(false)
const trafficStats = ref<TrafficStats | null>(null)
let traffic: Traffic | null = null

const yaw = 35
const minPitch = 45
const defaultPitch = 48
const maxPitch = 57
const pitch = ref(defaultPitch)
const yawRadians = (yaw * Math.PI) / 180
const baseHeight = 1.35
const baseDepth = 0.7
const minDistance = 3.5
const portrait = ref(false)
const overviewDistance = computed(() => {
  if (starter.value) return portrait.value ? 43 : 53
  return portrait.value ? 58 : 76
})
const fov = ref(35)
const radius = ref(overviewDistance.value)
const pan = ref(0)
const depthPan = ref(0)
const orbit = computed(() => yaw + 'deg ' + pitch.value + 'deg ' + radius.value + 'm')
const target = computed(() => {
  const x = pan.value * Math.cos(yawRadians) + depthPan.value * Math.sin(yawRadians)
  const z = baseDepth - pan.value * Math.sin(yawRadians) + depthPan.value * Math.cos(yawRadians)
  return x + 'm ' + baseHeight + 'm ' + z + 'm'
})
const dragging = ref(false)
const pointers = new Map<number, { x: number; y: number; rightButton: boolean }>()
let resizeObserver: ResizeObserver | undefined

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function showDay() {
  const model = viewer.value
  if (!model?.loaded || !model.duration) return
  // Keep the last day on the final pose instead of looping to Day 1.
  model.currentTime = Math.min(day.value - 1, model.duration - 0.001)
}

function configureTraffic() {
  const schedule = progression[day.value - 1]
  if (!schedule) return
  traffic?.configure({
    day: day.value,
    objectives: schedule.objectives,
    event: trafficEvent.value,
    cashier: cashier.value && day.value >= 28,
  })
}

function ready() {
  showDay()
  traffic?.dispose()
  if (viewer.value)
    traffic = createTraffic(viewer.value, (stats) => {
      trafficStats.value = stats
    })
  configureTraffic()
  status.value = 'ready'
}

function verticalSpan() {
  return 2 * radius.value * Math.tan((fov.value * Math.PI) / 360)
}

function constrainPan(candidate: number) {
  const canvas = viewer.value
  const aspect = canvas?.clientHeight ? canvas.clientWidth / canvas.clientHeight : 1
  const width = verticalSpan() * aspect
  const limit = starter.value
    ? Math.max(18, 29 - Math.max(0, width - 21) * 0.35)
    : Math.max(22, 39 - Math.max(0, width - 30) * 0.34)
  return clamp(candidate, -limit, limit)
}

function constrainDepth(candidate: number) {
  const limit = starter.value
    ? Math.max(17, 27 - verticalSpan() * 0.25)
    : Math.max(20, 33 - verticalSpan() * 0.23)
  return clamp(candidate, -limit, limit)
}

function zoom(factor: number) {
  radius.value = clamp(radius.value * factor, minDistance, overviewDistance.value)
  pan.value = constrainPan(pan.value)
  depthPan.value = constrainDepth(depthPan.value)
}

function move(horizontal: number, vertical = 0) {
  if (!viewer.value?.clientHeight) return
  const metersPerPixel = verticalSpan() / viewer.value.clientHeight
  pan.value = constrainPan(pan.value - horizontal * metersPerPixel)
  depthPan.value = constrainDepth(depthPan.value - vertical * metersPerPixel)
}

function tilt(change: number) {
  pitch.value = clamp(pitch.value + change, minPitch, maxPitch)
}

function toggleTilt() {
  pitch.value = pitch.value > defaultPitch ? defaultPitch : maxPitch
}

function pointerDown(event: PointerEvent) {
  if (status.value !== 'ready' || (event.button !== 0 && event.button !== 2) || pointers.size >= 2)
    return
  const element = event.currentTarget as HTMLElement
  element.focus({ preventScroll: true })
  element.setPointerCapture(event.pointerId)
  pointers.set(event.pointerId, {
    x: event.clientX,
    y: event.clientY,
    rightButton: event.button === 2,
  })
  dragging.value = true
  event.preventDefault()
}

function pointerMove(event: PointerEvent) {
  const prior = pointers.get(event.pointerId)
  if (!prior) return
  const next = { x: event.clientX, y: event.clientY, rightButton: prior.rightButton }
  pointers.set(event.pointerId, next)
  const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1]
  if (!other) {
    if (event.shiftKey || prior.rightButton) tilt((next.y - prior.y) * 0.09)
    else move(next.x - prior.x, next.y - prior.y)
    return
  }
  const previousGap = Math.hypot(prior.x - other.x, prior.y - other.y)
  const nextGap = Math.hypot(next.x - other.x, next.y - other.y)
  if (previousGap > 8 && nextGap > 8) zoom(previousGap / nextGap)
  move((next.x - prior.x) / 2, (next.y - prior.y) / 2)
}

function pointerEnd(event: PointerEvent) {
  pointers.delete(event.pointerId)
  dragging.value = pointers.size > 0
}

function wheel(event: WheelEvent) {
  if (event.deltaX && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
    move(-event.deltaX)
    return
  }
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1
  zoom(Math.exp(clamp(event.deltaY * unit, -240, 240) * 0.002))
}

function key(event: KeyboardEvent) {
  switch (event.key) {
    case 'ArrowLeft':
      move(65)
      break
    case 'ArrowRight':
      move(-65)
      break
    case 'ArrowUp':
      if (event.shiftKey) tilt(-3)
      else move(0, -65)
      break
    case 'ArrowDown':
      if (event.shiftKey) tilt(3)
      else move(0, 65)
      break
    case '+':
    case '=':
      zoom(1 / 1.19)
      break
    case '-':
      zoom(1.19)
      break
    case 'Home':
      resetView()
      break
    default:
      return
  }
  event.preventDefault()
}

function resetView() {
  pan.value = 0
  depthPan.value = 0
  pitch.value = defaultPitch
  radius.value = overviewDistance.value
}

watch([day, trafficEvent, cashier], configureTraffic)
watch(day, showDay)
watch(activeLot, () => {
  traffic?.dispose()
  traffic = null
  trafficStats.value = null
  status.value = 'loading'
  resetView()
})
watch(overviewDistance, (distance, previous) => {
  if (radius.value === previous || radius.value > distance) radius.value = distance
  pan.value = constrainPan(pan.value)
  depthPan.value = constrainDepth(depthPan.value)
})
watch([orbit, target], () => viewer.value?.jumpCameraToGoal(), { flush: 'post' })
onMounted(() => {
  if (!viewer.value) return
  resizeObserver = new ResizeObserver(([size]) => {
    if (!size || size.contentRect.height === 0) return
    portrait.value = size.contentRect.width / size.contentRect.height < 0.8
    fov.value = portrait.value ? 32 : 35
    pan.value = constrainPan(pan.value)
    depthPan.value = constrainDepth(depthPan.value)
  })
  resizeObserver.observe(viewer.value)
})
onUnmounted(() => {
  resizeObserver?.disconnect()
  traffic?.dispose()
})
</script>

<style scoped>
.wash-lot {
  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: #637646 url('@/assets/car-wash-grass.jpg') repeat;
  background-size: 152px 152px;
  color: #fff6e5;
  font:
    600 14px/1.4 system-ui,
    sans-serif;
}

.wash-viewer {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  filter: saturate(0.88);
  touch-action: none;
  --poster-color: transparent;
}

.wash-viewer.dragging {
  cursor: grabbing;
}
.wash-viewer:focus-visible,
button:focus-visible,
select:focus-visible {
  outline: 2px solid #ffc251;
  outline-offset: -2px;
}

.wash-viewer.vibrant-colors {
  filter: saturate(1.14) contrast(1.045);
}

.camera-tools,
.scene-status {
  position: absolute;
  color: #f3fbff;
  background: linear-gradient(145deg, #24557b, #142e50 78%);
  border: 1px solid #bdeafb81;
  border-radius: 12px;
  box-shadow:
    0 3px 0 #0d243eaa,
    0 4px 10px #0b223b44;
}

.camera-tools button {
  padding: 8px 12px;
  cursor: pointer;
}

.camera-tools {
  display: flex;
  bottom: max(14px, env(safe-area-inset-bottom));
  left: 14px;
}
.camera-tools button + button {
  border-left: 1px solid #ffffff2d;
}
.camera-tools button:hover {
  background: #ffffff15;
}
.scene-status {
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 10px 14px;
}
@media (max-width: 760px) {
  .camera-tools {
    bottom: 84px;
    left: auto;
    right: 9px;
  }
  .camera-tools button {
    padding: 6px 9px;
  }
}
</style>
