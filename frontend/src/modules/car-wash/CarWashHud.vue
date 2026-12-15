<template>
  <img class="brand" :src="logoUrl" alt="Idle Car Wash Empire" />

  <div class="status-bar" aria-label="Day preview controls">
    <button class="day-chip" type="button" @click="open('plan')">
      <i class="pi pi-sun" aria-hidden="true"></i> Day {{ day }}
    </button>
    <span class="bay-count"
      ><i class="pi pi-th-large" aria-hidden="true"></i> {{ bayCount }}
      {{ bayCount === 1 ? 'bay' : 'bays' }}</span
    >
    <div class="transport">
      <button type="button" aria-label="Previous day" :disabled="day === 1" @click="step(-1)">
        <i class="pi pi-step-backward-alt" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        :aria-label="playing ? 'Pause day preview' : 'Play day preview'"
        class="play"
        @click="playing = !playing"
      >
        <i :class="playing ? 'pi pi-pause' : 'pi pi-play'" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        aria-label="Next day"
        :disabled="day === progression.length"
        @click="step(1)"
      >
        <i class="pi pi-step-forward-alt" aria-hidden="true"></i>
      </button>
    </div>
  </div>

  <nav class="management" aria-label="Management">
    <button
      v-for="item in navigation"
      :key="item.key"
      type="button"
      :class="{ active: panel === item.key }"
      :aria-expanded="panel === item.key"
      :aria-label="item.label"
      @click="open(item.key)"
    >
      <span class="icon-tile" :class="item.color"
        ><i class="pi" :class="item.icon" aria-hidden="true"></i
      ></span>
      <span class="nav-label">{{ item.label }}</span>
    </button>
  </nav>

  <div class="utilities" aria-label="Game tools">
    <button type="button" aria-label="Overview" title="Overview" @click="open('overview')">
      <i class="pi pi-chart-bar" aria-hidden="true"></i>
    </button>
    <button type="button" aria-label="Day plan" title="Day plan" @click="open('plan')">
      <i class="pi pi-calendar" aria-hidden="true"></i>
    </button>
    <button type="button" aria-label="Settings" title="Settings" @click="open('settings')">
      <i class="pi pi-sliders-h" aria-hidden="true"></i>
    </button>
  </div>

  <div class="quick-actions" aria-label="Quick actions">
    <button
      v-for="item in quick"
      :key="item.key"
      type="button"
      :class="{ active: panel === item.key }"
      @click="open(item.key)"
    >
      <span class="icon-tile" :class="item.color"
        ><i class="pi" :class="item.icon" aria-hidden="true"></i
      ></span>
      {{ item.label }}
    </button>
  </div>

  <button
    v-if="traffic?.paymentDue && !(cashier && day >= 28)"
    class="collect-payment"
    type="button"
    @click="$emit('collect-payment')"
  >
    <i class="pi pi-credit-card" aria-hidden="true"></i> Collect payment
  </button>

  <section v-if="panel" class="drawer" :aria-label="panelTitle" @keydown.esc="panel = null">
    <header>
      <h2>{{ panelTitle }}</h2>
      <button type="button" aria-label="Close panel" @click="panel = null">
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
    </header>

    <template v-if="panel === 'plan' || panel === 'jobs'">
      <div v-if="panel === 'plan'" class="day-picker">
        <label for="preview-day">Preview day</label>
        <select id="preview-day" v-model.number="day">
          <option v-for="entry in progression" :key="entry.day" :value="entry.day">
            Day {{ entry.day }}
          </option>
        </select>
      </div>
      <div v-if="panel === 'plan'" class="tabs">
        <button
          v-for="tab in planTabs"
          :key="tab.key"
          type="button"
          :aria-pressed="planTab === tab.key"
          @click="planTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
      <ul v-if="panel === 'jobs' || planTab === 'missions'" class="bullet-list">
        <li v-for="objective in entry.objectives" :key="objective">
          {{ objective }}
          <span v-if="objectiveProgress(objective) !== null" class="objective-count">{{
            objectiveProgress(objective)
          }}</span>
        </li>
      </ul>
      <template v-else-if="planTab === 'unlocks'">
        <p>{{ entry.unlock }}</p>
        <p>Speed cap · Level {{ entry.speedCap }}</p>
      </template>
      <template v-else>
        <p v-for="rule in allRules" :key="rule">{{ rule }}</p>
      </template>
    </template>

    <template v-else-if="panel === 'overview'">
      <dl class="stats">
        <div>
          <dt>Preview day</dt>
          <dd>{{ day }} / {{ progression.length }}</dd>
        </div>
        <div>
          <dt>Available wash bays</dt>
          <dd>{{ bayCount }}</dd>
        </div>
        <div>
          <dt>Available supply racks</dt>
          <dd>{{ rackCount }}</dd>
        </div>
        <div>
          <dt>Daily objectives</dt>
          <dd>{{ entry.objectives.length }}</dd>
        </div>
      </dl>
    </template>

    <template v-else-if="panel === 'business'">
      <p>{{ entry.unlock }}</p>
      <div class="setting-row">
        <label for="traffic-event">Event traffic preview</label>
        <select id="traffic-event" v-model="trafficEvent">
          <option value="">Regular customers</option>
          <option v-for="event in availableEvents" :key="event.key" :value="event.key">
            {{ event.label }}
          </option>
        </select>
      </div>
      <p v-if="!availableEvents.length">Customer Rush opens on Day 5.</p>
    </template>

    <template v-else-if="panel === 'settings'">
      <div class="setting-row">
        <label for="color-intensity">Color intensity</label>
        <select id="color-intensity" v-model="colorMode">
          <option value="vibrant">Vibrant</option>
          <option value="soft">Soft</option>
        </select>
      </div>
      <button type="button" class="panel-action" @click="$emit('reset-camera')">
        Reset camera
      </button>
    </template>

    <template
      v-else-if="
        panel === 'build' || panel === 'parts' || panel === 'staff' || panel === 'technology'
      "
    >
      <ul class="catalog">
        <li v-for="item in catalogs[panel]" :key="item.label">
          <span>{{ item.label }}</span>
          <span class="date" :class="{ available: day >= item.day }">{{
            day >= item.day ? 'Available' : 'Day ' + item.day
          }}</span>
        </li>
      </ul>
    </template>

    <template v-else>
      <ul class="bullet-list">
        <li v-for="line in notes[panel]" :key="line">{{ line }}</li>
      </ul>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import logoUrl from '@/assets/Idle Car Wash Empire Logo.png?url'
import { progression, rules } from './progression'
import type { TrafficEvent, TrafficStats } from './traffic.js'

type Management =
  | 'jobs'
  | 'parts'
  | 'staff'
  | 'finance'
  | 'reviews'
  | 'business'
  | 'technology'
  | 'prices'
  | 'build'
type Panel = Management | 'plan' | 'overview' | 'settings'
type CatalogKey = 'parts' | 'staff' | 'technology' | 'build'
type NoteKey = 'finance' | 'reviews' | 'prices'

const day = defineModel<number>('day', { required: true })
const colorMode = defineModel<'vibrant' | 'soft'>('colorMode', { required: true })
const trafficEvent = defineModel<TrafficEvent>('trafficEvent', { required: true })
const cashier = defineModel<boolean>('cashier', { required: true })
const props = defineProps<{ traffic: TrafficStats | null }>()
defineEmits<{ 'reset-camera': []; 'collect-payment': [] }>()

const navigation: { key: Management; label: string; icon: string; color: string }[] = [
  { key: 'jobs', label: 'Jobs', icon: 'pi-list-check', color: 'mint' },
  { key: 'parts', label: 'Parts', icon: 'pi-box', color: 'amber' },
  { key: 'staff', label: 'Staff', icon: 'pi-users', color: 'sky' },
  { key: 'finance', label: 'Finance', icon: 'pi-wallet', color: 'amber' },
  { key: 'reviews', label: 'Reviews', icon: 'pi-star', color: 'coral' },
  { key: 'business', label: 'Business', icon: 'pi-shop', color: 'mint' },
  { key: 'technology', label: 'Technology', icon: 'pi-bolt', color: 'sky' },
  { key: 'prices', label: 'Prices', icon: 'pi-tag', color: 'coral' },
  { key: 'build', label: 'Build', icon: 'pi-hammer', color: 'amber' },
]
const quick = [
  { key: 'parts', label: 'Supply', icon: 'pi-box', color: 'amber' },
  { key: 'technology', label: 'Upgrade', icon: 'pi-arrow-up', color: 'mint' },
  { key: 'staff', label: 'Hire', icon: 'pi-user-plus', color: 'sky' },
] as const
const planTabs = [
  { key: 'missions', label: 'Missions' },
  { key: 'unlocks', label: 'Unlocks' },
  { key: 'rules', label: 'Rules' },
] as const
const panels = {
  plan: 'Day plan',
  overview: 'Overview',
  settings: 'Settings',
}
const allRules = [...rules.speedAndEvents, ...rules.difficulty]
const events = [
  { key: 'rush', label: 'Customer Rush', day: 5 },
  { key: 'rain', label: 'Rainy Day Rush', day: 39 },
  { key: 'club', label: 'Car Club Meet', day: 60 },
  { key: 'vip', label: 'VIP Customer', day: 76 },
  { key: 'convention', label: 'Luxury Car Convention', day: 84 },
] as const
const availableEvents = computed(() => events.filter((event) => day.value >= event.day))

watch(availableEvents, (available) => {
  if (trafficEvent.value && !available.some((event) => event.key === trafficEvent.value))
    trafficEvent.value = ''
})

function objectiveProgress(text: string) {
  const stats = props.traffic
  if (!stats) return null
  const objective = text.toLowerCase()
  const count = (value: string) => Number(value.replace(/,/g, ''))
  const washes = /^wash ([\d,]+) cars/.exec(objective)
  if (washes?.[1]) return stats.washed + ' / ' + count(washes[1])
  const payment = /^collect ([\d,]+) (automated )?payments/.exec(objective)
  if (payment?.[1])
    return (payment[2] ? stats.automatedPayments : stats.payments) + ' / ' + count(payment[1])
  const bay = /^serve ([\d,]+) cars in bay (\d+)/.exec(objective)
  if (bay?.[1] && bay[2]) return (stats.byBay[Number(bay[2])] ?? 0) + ' / ' + count(bay[1])
  if (/^serve/.test(objective)) {
    const types = [
      ...objective.matchAll(
        /([\d,]+) (hatchbacks?|sedans?|suvs?|pickup trucks?|sports cars?|rare vip luxury cars?|rare exotic cars?|exotic cars?)/g,
      ),
    ]
    const mapType = (type: string) => {
      if (type.includes('suv')) return 'SUV'
      if (type.includes('pickup')) return 'pickup'
      if (type.includes('sports')) return 'sports car'
      if (type.includes('vip')) return 'VIP luxury car'
      if (type.includes('exotic')) return 'exotic car'
      return type.startsWith('sedan') ? 'sedan' : 'hatchback'
    }
    if (types.length)
      return types
        .map((match) => {
          const category = mapType(match[2]!)
          return (stats.byType[category] ?? 0) + ' / ' + count(match[1]!) + ' ' + category
        })
        .join(' � ')
  }
  return null
}
const panel = ref<Panel | null>(null)
const planTab = ref<(typeof planTabs)[number]['key']>('missions')
const playing = ref(false)
let timer: number | undefined

const entry = computed(() => progression[day.value - 1]!)
const panelTitle = computed(() => {
  if (!panel.value) return ''
  return (
    navigation.find((item) => item.key === panel.value)?.label ??
    panels[panel.value as keyof typeof panels]
  )
})
const bayCount = computed(() => catalogs.build.filter((item) => day.value >= item.day).length)
const rackCount = computed(() => catalogs.parts.filter((item) => day.value >= item.day).length)
const catalogs: Record<CatalogKey, { label: string; day: number }[]> = {
  build: [1, 16, 31, 51].map((day, index) => ({ label: 'Wash Bay ' + (index + 1), day })),
  parts: [
    { label: 'Car shampoo', day: 1 },
    { label: 'Car wax', day: 7 },
    { label: 'Engine oil', day: 20 },
    { label: 'Detailing supplies', day: 26 },
    { label: 'Tire shine', day: 35 },
    { label: 'Glass cleaner', day: 40 },
    { label: 'Interior cleaner', day: 46 },
    { label: 'Brake fluid', day: 54 },
    { label: 'Wheel cleaner', day: 56 },
    { label: 'Coolant', day: 58 },
    { label: 'Microfiber towels', day: 61 },
    { label: 'Degreaser', day: 63 },
  ],
  staff: [
    { label: 'Recruitment', day: 10 },
    { label: 'First washing employee', day: 11 },
    { label: 'Second washing employee', day: 17 },
    { label: 'Office cashier', day: 28 },
    { label: 'Third washing employee', day: 32 },
    { label: 'Fourth washing employee', day: 52 },
    { label: 'Inventory assistant', day: 66 },
  ],
  technology: [
    { label: 'Manual payment and restocking', day: 1 },
    { label: 'Equipment maintenance', day: 21 },
    { label: 'Automatic payment', day: 28 },
    { label: 'Bulk supply purchasing', day: 49 },
    { label: 'Automatic restocking', day: 66 },
  ],
}
const notes = computed<Record<NoteKey, string[]>>(() => ({
  finance: [
    'Payment speed cap · Level ' + entry.value.speedCap,
    ...entry.value.objectives.filter((objective) => /coins|payments|profit/i.test(objective)),
    ...rules.difficulty.filter((rule) => rule.startsWith('Operational expenses')),
  ],
  reviews: [
    ...entry.value.objectives.filter((objective) => /satisfaction/i.test(objective)),
    ...rules.difficulty.filter((rule) => rule.startsWith('Customer patience')),
  ],
  business: [
    entry.value.unlock,
    ...rules.speedAndEvents.filter((rule) => rule.startsWith('Five repeatable')),
  ],
  prices: [
    'Day 50 · Premium packages become available.',
    'Day 70 · Luxury packages become available for eligible events.',
    'Day 72 · Premium service pricing upgrade unlocks.',
  ],
}))

function open(current: Panel) {
  playing.value = false
  panel.value = panel.value === current ? null : current
}

function step(delta: number) {
  day.value = Math.min(progression.length, Math.max(1, day.value + delta))
  if (day.value === progression.length) playing.value = false
}

function stopTimer() {
  if (timer !== undefined) window.clearInterval(timer)
  timer = undefined
}

watch(playing, (active) => {
  stopTimer()
  if (!active) return
  panel.value = null
  if (day.value === progression.length) day.value = 1
  timer = window.setInterval(() => step(1), 1400)
})
onUnmounted(stopTimer)
</script>

<style scoped>
.brand {
  position: absolute;
  top: 12px;
  left: 14px;
  width: clamp(92px, 10.5vw, 154px);
  pointer-events: none;
}
.status-bar,
.utilities,
.quick-actions,
.management,
.drawer {
  --paper: #f4fbff;
  --deep: #132a47;
  --ink: #122744;
  --rim: #bdeafb;
  position: absolute;
}
.status-bar {
  top: 17px;
  left: clamp(118px, 13vw, 190px);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px;
  color: var(--ink);
  background: linear-gradient(#fff, #d9edf7);
  border: 1px solid #fff;
  border-radius: 15px;
  box-shadow:
    0 3px 0 #203e628a,
    0 5px 16px #1227444f;
}
.day-chip,
.bay-count {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  white-space: nowrap;
  padding: 8px 10px;
}
.day-chip {
  background: #bce8fc;
  border-radius: 10px;
  font-weight: 850;
}
.day-chip i {
  color: #a4530b;
}
.transport {
  display: flex;
  align-items: center;
  gap: 3px;
}
.transport button {
  width: 32px;
  height: 32px;
  border-radius: 8px;
}
.transport .play {
  color: #172843;
  background: #ffd06b;
}
.transport button:disabled {
  opacity: 0.32;
}
.management {
  left: 14px;
  top: clamp(105px, 21vh, 145px);
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: calc(100dvh - clamp(105px, 21vh, 145px) - 65px);
  padding: 0 3px 6px 0;
  overflow: auto;
  scrollbar-width: thin;
}
.management button,
.utilities button,
.quick-actions button {
  color: #f3fbff;
  background: linear-gradient(145deg, #24557b, #142e50 78%);
  border: 1px solid #bdeafb81;
  box-shadow:
    0 3px 0 #0d243eaa,
    0 4px 10px #0b223b44;
}
.management button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 9px;
  width: 136px;
  padding: 5px 8px 5px 5px;
  border-radius: 13px;
  text-align: left;
}
.management button.active,
.quick-actions button.active {
  background: #306280;
  border-color: #c1f6f0;
}
.icon-tile {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 9px 7px 9px 7px;
  color: #153354;
  font-size: 14px;
  box-shadow: inset 0 1px 0 #ffffffba;
}
.mint {
  background: #87e0ce;
}
.amber {
  background: #ffd07b;
}
.sky {
  background: #a4dcff;
}
.coral {
  background: #ffb3a8;
}
.utilities {
  top: 17px;
  right: 14px;
  display: flex;
  gap: 7px;
}
.utilities button {
  width: 42px;
  height: 42px;
  border-radius: 13px;
  font-size: 17px;
}
.quick-actions {
  right: 14px;
  bottom: 14px;
  display: flex;
  gap: 7px;
}
.quick-actions button {
  display: grid;
  justify-items: center;
  gap: 4px;
  width: 67px;
  padding: 6px 4px;
  border-radius: 13px;
  font-size: 12px;
  font-weight: 850;
}
.quick-actions .icon-tile {
  width: 31px;
  height: 31px;
}
button:hover:not(:disabled) {
  filter: brightness(1.12);
}
button:focus-visible,
select:focus-visible {
  outline: 2px solid #ffb848;
  outline-offset: 2px;
}

.drawer {
  top: 71px;
  right: 14px;
  width: min(340px, calc(100% - 82px));
  max-height: calc(100dvh - 163px);
  padding: 14px;
  overflow: auto;
  color: var(--ink);
  background: #f4fbfff7;
  border: 1px solid #fff;
  border-radius: 15px;
  box-shadow:
    0 4px 0 #16345091,
    0 12px 23px #0b223b55;
}
.drawer header,
.day-picker,
.setting-row,
.catalog li,
.stats div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.drawer header {
  margin-bottom: 8px;
}
.drawer h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 850;
}
.drawer header button,
.drawer select,
.panel-action,
.tabs button {
  padding: 5px 9px;
  border-radius: 7px;
  background: #dceef8;
}
.drawer p,
.bullet-list,
.catalog,
.stats {
  margin: 9px 0 0;
}
.bullet-list {
  padding-left: 20px;
  list-style: disc;
}
.bullet-list li + li {
  margin-top: 5px;
}
.catalog li,
.stats div {
  padding: 7px 0;
  border-bottom: 1px solid #cde2ee;
}
.date {
  flex: none;
  font-size: 11px;
  color: #49627a;
}
.date.available {
  color: #09715a;
}
.stats dd {
  margin: 0;
  font-weight: 850;
}
.tabs {
  display: flex;
  gap: 4px;
  margin-top: 8px;
}
.tabs button[aria-pressed='true'] {
  color: #fff;
  background: #205982;
}
.collect-payment {
  position: absolute;
  right: 14px;
  bottom: 92px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  color: #172843;
  background: #ffd06b;
  border: 1px solid #fff0b8;
  border-radius: 10px;
  box-shadow: 0 3px 8px #10274162;
}
.objective-count {
  display: inline-block;
  margin-left: 5px;
  font-weight: 850;
  color: #136757;
}
.panel-action {
  margin-top: 10px;
}
@media (max-width: 760px) {
  .status-bar {
    left: auto;
    right: 14px;
    top: 12px;
  }
  .bay-count {
    display: none;
  }
  .utilities {
    top: 69px;
  }
  .utilities button {
    width: 35px;
    height: 35px;
  }
  .drawer {
    top: 115px;
    max-height: calc(100dvh - 207px);
  }
  .management {
    left: 9px;
    top: 109px;
  }
  .management button {
    width: 42px;
    padding: 5px;
    justify-content: center;
  }
  .nav-label {
    display: none;
  }
  .collect-payment {
    bottom: 128px;
  }
  .quick-actions {
    right: 9px;
    bottom: 9px;
  }
  .quick-actions button {
    width: 55px;
    font-size: 11px;
  }
}
</style>
