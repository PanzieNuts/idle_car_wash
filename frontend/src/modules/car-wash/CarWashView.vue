<template>
  <main class="wash-lot">
    <model-viewer
      ref="viewer"
      :src="activeLot"
      :poster="lotStage === lotExpansions.length ? posterUrl : undefined"
      class="wash-viewer"
      :class="{ dragging, 'vibrant-colors': colorMode === 'vibrant' }"
      :camera-orbit="orbit"
      :camera-target="target"
      :field-of-view="fov + 'deg'"
      :min-camera-orbit="yaw + 'deg ' + minPitch + 'deg ' + minDistance + 'm'"
      :max-camera-orbit="yaw + 'deg ' + maxPitch + 'deg ' + overviewDistance + 'm'"
      animation-name="Facility unlock preview"
      interpolation-decay="22"
      :shadow-intensity="shadows ? 0.25 + daylight * 0.45 : 0"
      :tone-mapping="colorMode === 'vibrant' ? 'aces' : 'agx'"
      :exposure="(colorMode === 'vibrant' ? 0.94 : 0.86) * (0.63 + daylight * 0.37)"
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

    <div class="night-tint" :style="{ opacity: (1 - daylight) * 0.23 }" aria-hidden="true"></div>

    <div class="service-markers">
      <button
        v-if="gatePosition"
        type="button"
        class="gate-sign"
        :class="{ closed: !shopOpen }"
        :style="{ left: gatePosition.x + '%', top: gatePosition.y + '%' }"
        :aria-pressed="shopOpen"
        :aria-label="shopOpen ? 'Close the car wash' : 'Open the car wash'"
        @click="shopOpen = !shopOpen"
      >
        <i class="pi" :class="shopOpen ? 'pi-lock-open' : 'pi-lock'" aria-hidden="true"></i>
        {{ shopOpen ? 'Open' : 'Closed' }}
      </button>
      <div
        v-for="marker in serviceMarkers"
        :key="marker.id"
        class="service-marker"
        :class="{ 'service-running': marker.kind === 'service' && marker.running }"
        :style="{
          left: marker.x + '%',
          top: marker.y + '%',
          '--service-progress': marker.kind === 'service' ? marker.fraction * 100 + '%' : undefined,
        }"
      >
        <button
          v-if="marker.kind === 'payment'"
          class="payment-coin"
          type="button"
          :aria-label="'Collect ' + coinsPerPayment + ' coins'"
          :title="'Collect ' + coinsPerPayment + ' coins'"
          @click="traffic?.collect()"
        >
          <CoinIcon />
        </button>
        <span v-else-if="marker.kind === 'event'" class="service-label event-vehicle">
          {{ marker.vehicle }}
        </span>
        <template v-else>
          <span v-if="marker.vehicle" class="service-label event-vehicle">{{ marker.vehicle }}</span>
          <button
            v-if="!marker.running"
            class="service-ring"
            type="button"
            :disabled="(rackUnits[marker.supply] ?? rackCapacity) === 0"
            :aria-label="'Start ' + marker.name"
            @click="traffic?.applyService(marker.id)"
          >
            <span aria-hidden="true">{{ marker.emoji }}</span>
          </button>
          <span v-else class="service-ring" aria-hidden="true"
            ><span>{{ marker.emoji }}</span></span
          >
          <span class="service-label">
            {{ marker.name }} · {{ marker.seconds }}s
            <template v-if="!marker.running && rackUnits[marker.supply] === 0">
              · Out of stock</template
            >
          </span>
        </template>
      </div>
    </div>

    <CarWashHud
      :day="day"
      :preview-mode="previewMode"
      @skip-day="skipDay"
      :staff="staff"
      :payroll="payroll"
      :restocked-units="restockedToday"
      :customers-on-site="trafficStats?.customers ?? 0"
      @hire="hire"
      @next-day="startNextDay"
      :game-time="gameTime"
      :is-night="isNight"
      @settings="settingsOpen = true"
      :reward-tool="rewardTool"
      @rewards="rewardsOpen = true"
      :traffic="trafficStats"
      :can-host-event="shopOpen && status === 'ready'"
      @host-event="hostEvent"
      :coins="coins"
      :buildings="buildings"
      @buy-build="buyBuild"
      @view-plot="viewPlot"
      :stocks="stocks"
      @restock="startRestock"
      :mechanical-bolts="mechanicalBolts"
    />
    <RewardsPanel
      v-if="rewardsOpen && rewardTool"
      :mode="rewardTool"
      @close="rewardsOpen = false"
    />
    <GameSettings
      v-if="settingsOpen"
      v-model:color-mode="colorMode"
      v-model:pan-speed="panSpeed"
      v-model:zoom-speed="zoomSpeed"
      v-model:shadows="shadows"
      @close="settingsOpen = false"
      @reset-camera="resetView"
      @sign-out="signOut"
    />

    <p v-if="status !== 'ready'" class="scene-status" role="status">
      {{ status === 'error' ? 'The car wash layout could not load.' : 'Loading the car wash…' }}
    </p>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { TOKEN_KEY } from '@/shared/constant'
import { authenticatedUser, authService } from '@/modules/auth/auth.service'
import { ADMIN_ROLE, PLAYER_ROLE } from '@/modules/auth/auth.type'
import type { ModelViewerElement } from '@/shared/configuration/model-viewer'
import '@/shared/configuration/model-viewer'
import posterUrl from '@/assets/car-wash-lot-poster.jpg?url'
import expandedLot from '@/assets/Car Wash Lot.glb?url'
import starterLot from '@/assets/Car Wash Starter Lot.glb?url'
import GameSettings from './GameSettings.vue'
import RewardsPanel from './RewardsPanel.vue'
import { businessStorageFor } from './business-storage'
import { rewardsService } from './rewards.service'
import CarWashHud from './CarWashHud.vue'
import CoinIcon from './CoinIcon.vue'
import {
  buildLockReason,
  lotCenterZ,
  lotExpansions,
  lotPlotBounds,
  lotWidth,
  progression,
  supplyRacks,
  washBays,
  type BuildItem,
  type LotPlot,
  type RackStock,
} from './progression'
import { staffProfile, staffRoles, type Employee } from './staff'
import { createTraffic, type CarMarker, type Traffic, type TrafficStats } from './traffic.js'
import { events, type TrafficEvent } from './events'

const router = useRouter()
const account = authenticatedUser.value
const rewardTool =
  account?.role === ADMIN_ROLE ? 'admin' : account?.role === PLAYER_ROLE ? 'player' : undefined
const rewardsOpen = ref(false)
const businessStorage = businessStorageFor(account?.id)

async function signOut() {
  try {
    await authService.logout()
  } catch {
    // A local sign-out still works when the server is unavailable.
  } finally {
    authenticatedUser.value = null
    sessionStorage.removeItem(TOKEN_KEY)
    await router.replace({ name: 'login' })
  }
}

const viewer = ref<ModelViewerElement | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const minutesPerDay = 24 * 60
const openingMinute = 8 * 60
const gameMinutesPerSecond = 6
const day = ref(1)
const previewMode = ref(false)
const gameMinute = ref(openingMinute)
const shopOpen = ref(true)
const gatePosition = ref<{ x: number; y: number } | null>(null)
const gameTime = computed(() => {
  const minute = Math.floor(gameMinute.value)
  const hours = String(Math.floor(minute / 60)).padStart(2, '0')
  return hours + ':' + String(minute % 60).padStart(2, '0')
})
const isNight = computed(() => gameMinute.value < 6 * 60 || gameMinute.value >= 19 * 60)
const daylight = computed(() => {
  const sunrise = (gameMinute.value - 5 * 60) / (2 * 60)
  const sunset = (20 * 60 - gameMinute.value) / (2 * 60)
  return Math.max(0, Math.min(1, sunrise, sunset))
})
let gameClock: number | undefined
let lastClockTick = 0

function advanceClock() {
  const now = performance.now()
  const elapsed = Math.min((now - lastClockTick) / 1000, 0.5)
  lastClockTick = now
  if (status.value !== 'ready' || document.hidden) return
  advanceRestocks(elapsed)
  gameMinute.value = Math.min(minutesPerDay - 1, gameMinute.value + elapsed * gameMinutesPerSecond)
}

function resetClockTick() {
  lastClockTick = performance.now()
}
const settingsOpen = ref(false)
const panSpeed = ref(100)
const zoomSpeed = ref(100)
const shadows = ref(true)
const colorMode = ref<'vibrant' | 'soft'>('vibrant')
const trafficStats = ref<TrafficStats | null>(null)
const buildCatalog = [...washBays, ...supplyRacks, ...lotExpansions]
const purchasedBuildings = ref<string[]>([])
const lotStage = computed(() =>
  lotExpansions.filter((item) => purchasedBuildings.value.includes(item.id)).length,
)
const starter = computed(() => lotStage.value === 0)
const activeLot = computed(() => (starter.value ? starterLot : expandedLot))
const lotCenterX = computed(() => (lotWidth(lotStage.value) - lotWidth(0)) / 2)
const plotPreviews = computed(() =>
  lotExpansions.slice(lotStage.value).map(({ plot }, index) =>
    ({ ...lotPlotBounds(plot), next: index === 0 }),
  ),
)
let resumeTrafficStats: TrafficStats | undefined
const buildings = computed<BuildItem[]>(() =>
  buildCatalog.map((item) => ({
    ...item,
    owned: item.price === 0 || purchasedBuildings.value.includes(item.id),
  })),
)
const rackCapacity = 10
const restockDuration = 10
const restockedToday = ref(0)
const stockStorageKey = 'idle-car-wash-stock'
const rackUnits = ref<Record<string, number>>({})
const restocks = ref<Record<string, number>>({})
try {
  const saved: unknown = JSON.parse(businessStorage.read(stockStorageKey) ?? '{}')
  if (saved && typeof saved === 'object') {
    for (const { label } of supplyRacks) {
      const amount = (saved as Record<string, unknown>)[label]
      if (
        typeof amount === 'number' &&
        Number.isInteger(amount) &&
        amount >= 0 &&
        amount <= rackCapacity
      )
        rackUnits.value[label] = amount
    }
  }
} catch {
  // Start with stocked racks if browser storage is unavailable.
}
watch(
  rackUnits,
  (value) => {
    if (previewMode.value) return
    try {
      businessStorage.write(stockStorageKey, JSON.stringify(value))
    } catch {
      // Keep the current inventory in memory.
    }
  },
  { deep: true },
)

const stocks = computed<RackStock[]>(() =>
  supplyRacks.map((rack) => ({
    ...rack,
    owned: rack.price === 0 || purchasedBuildings.value.includes(rack.id),
    units: rackUnits.value[rack.label] ?? rackCapacity,
    capacity: rackCapacity,
    restockSeconds: Math.ceil(restocks.value[rack.label] ?? 0),
  })),
)

function startRestock(label: string, duration = restockDuration) {
  const rack = stocks.value.find((item) => item.label === label)
  if (!rack?.owned || day.value < rack.day || rack.restockSeconds || rack.units >= rack.capacity)
    return
  restocks.value[label] = duration
}

function advanceRestocks(elapsed: number) {
  const assistant = staff.value.find((employee) => employee.role === 'stock')
  if (assistant) {
    for (const rack of stocks.value) {
      if (rack.units === 0) startRestock(rack.label, staffProfile(assistant).seconds)
    }
  }
  for (const [label, seconds] of Object.entries(restocks.value)) {
    if (seconds > elapsed) restocks.value[label] = seconds - elapsed
    else {
      restockedToday.value += rackCapacity - (rackUnits.value[label] ?? rackCapacity)
      rackUnits.value[label] = rackCapacity
      delete restocks.value[label]
    }
  }
}

function takeStock(label: string) {
  const rack = stocks.value.find((item) => item.label === label)
  if (!rack?.owned || day.value < rack.day) return false
  const units = rack.units
  if (units === 0) return false
  rackUnits.value[label] = units - 1
  return true
}

const coinsPerPayment = 100
const gameStorageKey = 'idle-car-wash-business'
const mechanicalBolts = 0
const coins = ref(0)
let hasSavedBalance = false
let coinReportInFlight = false
let queuedCoinReport: number | undefined
let lastReportedBalance: number | undefined
const staff = ref<Employee[]>([])
const payroll = computed(() => staff.value.reduce((total, employee) => total + employee.salary, 0))
try {
  const saved = JSON.parse(businessStorage.read(gameStorageKey) ?? 'null')
  const legacyCoins = businessStorage.read('idle-car-wash-coins')
  const savedCoins = saved?.coins ?? (legacyCoins === null ? undefined : Number(legacyCoins))
  if (Number.isSafeInteger(savedCoins) && savedCoins >= 0) {
    coins.value = savedCoins
    hasSavedBalance = true
  }
  if (Number.isInteger(saved?.day) && saved.day >= 1 && saved.day <= progression.length)
    day.value = saved.day
  if (Array.isArray(saved?.buildings)) {
    const existing = new Set<unknown>(saved.buildings)
    // Older saves may have paid for the plot that previously preceded Bay 2.
    if (['bay-1-plot', 'east-annex', 'lot-east-1'].some((id) => existing.has(id))) {
      coins.value += 1000
    }
    const legacyStage = Math.max(
      ...[1, 2, 3].map((plot) => existing.has('lot-east-' + plot) ? plot : 0),
      ...washBays.map((bay) => existing.has(bay.id) ? bay.bay : 0),
      ...lotExpansions.map((item) => existing.has(item.id) ? item.plot : 0),
    )
    for (const item of lotExpansions) {
      if (item.plot <= legacyStage) existing.add(item.id)
    }
    purchasedBuildings.value = buildCatalog
      .filter((item) => item.price > 0 && existing.has(item.id))
      .map((item) => item.id)
  }
  if (Array.isArray(saved?.staff)) {
    for (const employee of saved.staff) {
      if (
        employee &&
        typeof employee.name === 'string' &&
        Number.isSafeInteger(employee.salary) &&
        employee.salary > 0 &&
        staffRoles.some((role) => role.id === employee.role && role.day <= day.value) &&
        !staff.value.some((member) => member.role === employee.role)
      )
        staff.value.push(employee)
    }
  }
} catch {
  // The business still works for this visit when browser storage is unavailable.
}

function queueCoinReport() {
  if (rewardTool !== 'player' || previewMode.value) return
  queuedCoinReport = coins.value
  if (!coinReportInFlight) void flushCoinReport()
}

async function flushCoinReport() {
  coinReportInFlight = true
  try {
    while (queuedCoinReport !== undefined && authenticatedUser.value?.id === account?.id) {
      const balance = queuedCoinReport
      queuedCoinReport = undefined
      if (balance === lastReportedBalance) continue
      await rewardsService.reportCoins(balance)
      lastReportedBalance = balance
    }
  } catch {
    // The next business save can retry without interrupting the game.
  } finally {
    if (authenticatedUser.value?.id !== account?.id) queuedCoinReport = undefined
    coinReportInFlight = false
  }
}

function saveBusiness() {
  if (previewMode.value) return
  queueCoinReport()
  try {
    businessStorage.write(
      gameStorageKey,
      JSON.stringify({
        coins: coins.value,
        day: day.value,
        staff: staff.value,
        buildings: purchasedBuildings.value,
      }),
    )
  } catch {
    // Keep the current business state in memory.
  }
}

function buyBuild(id: string) {
  const item = buildings.value.find((building) => building.id === id)
  if (!item || item.owned || coins.value < item.price) return
  if (buildLockReason(item, day.value, buildings.value)) return
  if (item.plot) {
    resumeTrafficStats = trafficStats.value ?? undefined
  }
  coins.value -= item.price
  purchasedBuildings.value = [...purchasedBuildings.value, id]
  saveBusiness()
}

function hostEvent(id: TrafficEvent) {
  const event = events[id]
  if (!event || day.value < event.day || !shopOpen.value || coins.value < event.price) return
  if (!traffic?.startEvent(id)) return
  coins.value -= event.price
  saveBusiness()
}

function creditPayment() {
  coins.value += coinsPerPayment
  saveBusiness()
}

function hire(employee: Employee) {
  const role = staffRoles.find((item) => item.id === employee.role)
  if (!role || role.day > day.value || staff.value.some((member) => member.role === role.id)) return
  if (coins.value < payroll.value + employee.salary) return
  staff.value.push(employee)
  saveBusiness()
}

function skipDay(offset: -1 | 1) {
  const nextDay = Math.min(progression.length, Math.max(1, day.value + offset))
  if (nextDay === day.value) return
  if (!previewMode.value) {
    previewMode.value = true
    coins.value = Math.max(coins.value, 1500)
  }
  day.value = nextDay
  gameMinute.value = openingMinute
  restockedToday.value = 0
  shopOpen.value = false
}

function startNextDay(currentDay: number) {
  if (currentDay !== day.value || day.value >= progression.length || coins.value < payroll.value)
    return
  if (traffic?.customerCount()) {
    shopOpen.value = false
    return
  }
  coins.value -= payroll.value
  day.value++
  gameMinute.value = openingMinute
  restockedToday.value = 0
  shopOpen.value = true
  saveBusiness()
}
let traffic: Traffic | null = null
const serviceMarkers = ref<CarMarker[]>([])

const yaw = 35
const minPitch = 45
const defaultPitch = 48
const maxPitch = 57
const pitch = ref(defaultPitch)
const yawRadians = (yaw * Math.PI) / 180
const baseHeight = 1.35
const baseDepth = 0.7
const minDistance = 3.5
const aspectRatio = ref(1)
const portrait = computed(() => aspectRatio.value < 0.8)
const fov = computed(() => (portrait.value ? 32 : 35))
const defaultDistance = computed(() => {
  const expandedFraction = lotStage.value / lotExpansions.length
  return portrait.value ? 43 + 15 * expandedFraction : 53 + 23 * expandedFraction
})
const overviewDistance = computed(() =>
  Math.max(defaultDistance.value, plotDistance(lotPlotBounds(lotExpansions[0]!.plot))),
)
const radius = ref(defaultDistance.value)
const pan = ref(0)
const depthPan = ref(0)
const orbit = computed(() => yaw + 'deg ' + pitch.value + 'deg ' + radius.value + 'm')
const target = computed(() => {
  const x = lotCenterX.value + pan.value * Math.cos(yawRadians) + depthPan.value * Math.sin(yawRadians)
  const z = baseDepth - pan.value * Math.sin(yawRadians) + depthPan.value * Math.cos(yawRadians)
  return x + 'm ' + baseHeight + 'm ' + z + 'm'
})
const dragging = ref(false)
const pointers = new Map<number, { x: number; y: number; rightButton: boolean }>()
let resizeObserver: ResizeObserver | undefined
let focusedPlotId: string | undefined

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function showDay() {
  const model = viewer.value
  if (!model?.loaded || !model.duration) return
  // Keep the last day on the final pose instead of looping to Day 1.
  model.currentTime = Math.min(day.value - 1, model.duration - 0.001)
}

function configureTraffic() {
  const schedule = progression[day.value - 1]
  if (!schedule || !traffic || status.value !== 'ready') return
  const cashier = staff.value.find((employee) => employee.role === 'cashier')
  traffic.configure({
    day: day.value,
    objectives: schedule.objectives,
    cashier: Boolean(cashier),
    cashierSeconds: cashier ? staffProfile(cashier).seconds : undefined,
    washerDelays: staff.value
      .filter((employee) => employee.role.startsWith('wash'))
      .map((employee) => staffProfile(employee).seconds)
      .sort((a, b) => a - b),
    open: shopOpen.value,
    buildings: buildings.value.flatMap((item) =>
      item.node
        ? [{ node: item.node, bay: item.bay, installed: day.value >= item.day && item.owned }]
        : [],
    ),
    plotPreviews: plotPreviews.value,
    resumeStats: resumeTrafficStats,
    supplies: stocks.value
      .filter((rack) => rack.owned && day.value >= rack.day)
      .map((rack) => rack.label),
  })
  resumeTrafficStats = undefined
}

function ready() {
  showDay()
  traffic?.dispose()
  if (viewer.value)
    traffic = createTraffic(
      viewer.value,
      (stats) => {
        trafficStats.value = stats
      },
      {
        lotStage: lotStage.value,
        onPayment: creditPayment,
        takeStock,
        publishGate: (position) => {
          gatePosition.value = position
        },
        publishMarkers: (markers) => {
          serviceMarkers.value = markers
        },
      },
    )
  status.value = 'ready'
  configureTraffic()
  traffic?.setNightLighting(1 - daylight.value)
}

function plotDistance(plot: LotPlot) {
  const vertical = (fov.value * Math.PI) / 360
  const horizontal = Math.atan(Math.tan(vertical) * aspectRatio.value)
  const pitchRadians = (defaultPitch * Math.PI) / 180
  const groundWidth = (plot.width * Math.cos(yawRadians) + plot.depth * Math.sin(yawRadians)) / 2
  const groundDepth = (plot.width * Math.sin(yawRadians) + plot.depth * Math.cos(yawRadians)) / 2
  const projectedHeight = groundDepth * Math.cos(pitchRadians) + baseHeight * Math.sin(pitchRadians)
  const nearestEdge = groundDepth * Math.sin(pitchRadians) + baseHeight * Math.cos(pitchRadians)
  return nearestEdge + 1.12 * Math.max(groundWidth / Math.tan(horizontal), projectedHeight / Math.tan(vertical))
}

function viewPlot(id: string) {
  const item = lotExpansions.find((entry) => entry.id === id)
  if (!item) return
  const plot = lotPlotBounds(item.plot)
  const x = plot.x - lotCenterX.value
  const z = lotCenterZ - baseDepth
  focusedPlotId = id
  pitch.value = defaultPitch
  radius.value = plotDistance(plot)
  pan.value = x * Math.cos(yawRadians) - z * Math.sin(yawRadians)
  depthPan.value = x * Math.sin(yawRadians) + z * Math.cos(yawRadians)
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
  const plotLimit = (lotPlotBounds(washBays.length).x - lotCenterX.value) * Math.cos(yawRadians)
  return clamp(candidate, -limit, Math.max(limit, plotLimit))
}

function constrainDepth(candidate: number) {
  const limit = starter.value
    ? Math.max(17, 27 - verticalSpan() * 0.25)
    : Math.max(20, 33 - verticalSpan() * 0.23)
  const plotLimit = (lotPlotBounds(washBays.length).x - lotCenterX.value) * Math.sin(yawRadians)
  return clamp(candidate, -limit, Math.max(limit, plotLimit))
}

function zoom(factor: number) {
  focusedPlotId = undefined
  radius.value = clamp(
    radius.value * factor ** (zoomSpeed.value / 100),
    minDistance,
    overviewDistance.value,
  )
  pan.value = constrainPan(pan.value)
  depthPan.value = constrainDepth(depthPan.value)
}

function move(horizontal: number, vertical = 0) {
  if (!viewer.value?.clientHeight) return
  focusedPlotId = undefined
  const metersPerPixel = (verticalSpan() / viewer.value.clientHeight) * (panSpeed.value / 100)
  pan.value = constrainPan(pan.value - horizontal * metersPerPixel)
  depthPan.value = constrainDepth(depthPan.value - vertical * metersPerPixel)
}

function tilt(change: number) {
  focusedPlotId = undefined
  pitch.value = clamp(pitch.value + change, minPitch, maxPitch)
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
  focusedPlotId = undefined
  pan.value = 0
  depthPan.value = 0
  pitch.value = defaultPitch
  radius.value = defaultDistance.value
}

watch([day, shopOpen, () => staff.value.length, purchasedBuildings], configureTraffic, {
  flush: 'post',
})
watch(day, showDay)
watch(daylight, (level) => traffic?.setNightLighting(1 - level))
watch(activeLot, () => {
  traffic?.dispose()
  traffic = null
  trafficStats.value = null
  status.value = 'loading'
  resetView()
})
watch(lotStage, (stage, previous) => {
  if (stage === 0 || previous === 0 || status.value !== 'ready') return
  resetView()
  ready()
})
watch(defaultDistance, (distance, previous) => {
  if (!focusedPlotId && radius.value === previous) radius.value = distance
})
watch(overviewDistance, (distance) => {
  if (radius.value > distance) radius.value = distance
  pan.value = constrainPan(pan.value)
  depthPan.value = constrainDepth(depthPan.value)
})
watch([orbit, target], () => viewer.value?.jumpCameraToGoal(), { flush: 'post' })
onMounted(() => {
  if (hasSavedBalance) queueCoinReport()
  if (!viewer.value) return
  resizeObserver = new ResizeObserver(([size]) => {
    if (!size || size.contentRect.height === 0) return
    if (size.contentRect.width === 0) return
    aspectRatio.value = size.contentRect.width / size.contentRect.height
    if (focusedPlotId) {
      viewPlot(focusedPlotId)
      return
    }
    pan.value = constrainPan(pan.value)
    depthPan.value = constrainDepth(depthPan.value)
  })
  resizeObserver.observe(viewer.value)
  resetClockTick()
  document.addEventListener('visibilitychange', resetClockTick)
  gameClock = window.setInterval(advanceClock, 200)
})
onUnmounted(() => {
  if (gameClock !== undefined) window.clearInterval(gameClock)
  document.removeEventListener('visibilitychange', resetClockTick)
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

.service-markers {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.service-marker {
  --ring-color: #ffc84c;
  position: absolute;
  display: grid;
  justify-items: center;
  gap: 3px;
  transform: translate(-50%, -100%);
  white-space: nowrap;
}
.gate-sign {
  position: absolute;
  transform: translate(-50%, -100%);
  padding: 4px 9px;
  color: #fff;
  background: #117645;
  border: 2px solid #c7fde0;
  border-radius: 7px;
  box-shadow: 0 3px #16375299;
  font-size: 11px;
  font-weight: 900;
  cursor: pointer;
  pointer-events: auto;
  white-space: nowrap;
}
.gate-sign.closed {
  background: #ad2940;
  border-color: #ffc9d4;
}
.service-marker.service-running {
  --ring-color: #50dc8a;
}
.service-ring {
  display: grid;
  width: 44px;
  height: 44px;
  padding: 4px;
  place-items: center;
  background: conic-gradient(var(--ring-color) var(--service-progress), #203c61 0);
  border: 2px solid #d5f0ff;
  border-radius: 50%;
  box-shadow: 0 3px 8px #0d2549a8;
}
button.service-ring:enabled {
  cursor: pointer;
  pointer-events: auto;
}
button.service-ring:enabled:hover {
  filter: brightness(1.2);
}
.service-ring > span {
  display: grid;
  width: 100%;
  height: 100%;
  place-items: center;
  background: #f0faff;
  border-radius: 50%;
  font-size: 18px;
}
.payment-coin {
  --coin-size: 43px;
  display: grid;
  width: var(--coin-size);
  height: var(--coin-size);
  place-items: center;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 50%;
  box-shadow: 0 4px 9px #102b58aa;
  cursor: pointer;
  pointer-events: auto;
}
.payment-coin:hover {
  filter: brightness(1.15);
}
.service-label {
  padding: 1px 6px;
  color: #f4fbff;
  background: #193b63;
  border-radius: 9px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.event-vehicle {
  color: #312066;
  background: #e4d7ff;
  white-space: nowrap;
}
.night-tint {
  position: absolute;
  inset: 0;
  background: #101a43;
  pointer-events: none;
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

.scene-status {
  position: absolute;
  color: #f3fbff;
  background: linear-gradient(145deg, #24557b, #142e50 78%);
  border: 1px solid #bdeafb81;
  border-radius: 12px;
  box-shadow:
    0 3px 0 #0d243eaa,
    0 4px 10px #0b223b44;

  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 10px 14px;
}
</style>
