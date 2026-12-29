<template>
  <img class="brand" :src="logoUrl" alt="Idle Car Wash Empire" />

  <div class="status-bar" aria-label="Game day and time">
    <button
      class="day-step"
      type="button"
      aria-label="Previous day"
      title="Previous day preview"
      :disabled="day <= 1"
      @click="$emit('skip-day', -1)"
    >
      <i class="pi pi-step-backward-alt" aria-hidden="true"></i>
    </button>
    <button class="day-chip" type="button" @click="open('plan')">
      <i class="pi" :class="isNight ? 'pi-moon' : 'pi-sun'" aria-hidden="true"></i>
      <span>Day {{ day }}</span>
      <span v-if="previewMode" class="preview-badge">Test</span>
      <time class="day-clock" :datetime="gameTime">{{ gameTime }}</time>
    </button>
    <button
      class="day-step"
      type="button"
      aria-label="Next day"
      title="Next day preview"
      :disabled="day >= progression.length"
      @click="$emit('skip-day', 1)"
    >
      <i class="pi pi-step-forward-alt" aria-hidden="true"></i>
    </button>
    <span class="bay-count"
      ><i class="pi pi-th-large" aria-hidden="true"></i> {{ bayCount }}
      {{ bayCount === 1 ? 'bay' : 'bays' }}</span
    >
  </div>

  <dl class="currency-balances" aria-label="Game balances">
    <div class="currency-balance">
      <dt><CoinIcon /> Coins</dt>
      <dd>{{ balanceFormat.format(coins) }}</dd>
    </div>
    <div class="currency-balance">
      <dt><span class="bolt-icon" aria-hidden="true"></span>Bolts</dt>
      <dd>{{ balanceFormat.format(mechanicalBolts) }}</dd>
    </div>
  </dl>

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
    <button type="button" aria-label="Progress" title="Progress" @click="open('plan')">
      <i class="pi pi-calendar" aria-hidden="true"></i>
    </button>
    <button v-if="rewardTool === 'player'" type="button" aria-label="Rewards" title="Rewards" @click="openRewards">
      <i class="pi pi-gift" aria-hidden="true"></i>
    </button>
    <button v-if="rewardTool === 'admin'" type="button" aria-label="Admin" title="Admin" @click="openRewards">
      <i class="pi pi-inbox" aria-hidden="true"></i>
    </button>
    <button type="button" aria-label="Settings" title="Settings" @click="openSettings">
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

  <section
    v-if="panel"
    class="drawer"
    :class="{
      catalogue: isCatalogue,
      'progress-drawer':
        panel === 'plan' ||
        panel === 'jobs' ||
        panel === 'parts' ||
        panel === 'staff' ||
        panel === 'recruitment' ||
        panel === 'reviews' ||
        panel === 'build' ||
        panel === 'events',
    }"
    :aria-label="panelTitle"
    @keydown.esc="panel = null"
  >
    <header>
      <h2>
        <span
          v-if="panel === 'plan' || panel === 'jobs'"
          class="progress-emblem"
          aria-hidden="true"
        >
          <i class="pi pi-calendar"></i>
        </span>
        <span v-if="panel === 'parts'" class="progress-emblem" aria-hidden="true">
          <i class="pi pi-box"></i>
        </span>
        <span
          v-if="panel === 'staff' || panel === 'recruitment'"
          class="progress-emblem"
          aria-hidden="true"
        >
          <i class="pi pi-users"></i>
        </span>
        <span v-if="panel === 'reviews'" class="progress-emblem" aria-hidden="true">
          <i class="pi pi-star-fill"></i>
        </span>
        <span v-if="panel === 'build'" class="progress-emblem" aria-hidden="true">
          <i class="pi pi-hammer"></i>
        </span>
        <span v-if="panel === 'events'" class="progress-emblem" aria-hidden="true">
          <i class="pi pi-sparkles"></i>
        </span>
        {{ panelTitle }}
      </h2>
      <strong v-if="isCatalogue" class="balance">{{ balanceFormat.format(coins) }} coins</strong>
      <button type="button" aria-label="Close panel" @click="panel = null">
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
    </header>

    <template v-if="isCatalogue">
      <p v-if="panel === 'events' && traffic?.activeEvent" class="event-status" role="status">
        {{ events[traffic.activeEvent].label }} · {{ traffic.eventArrivalsLeft }} still to enter
        <template v-if="!canHostEvent"> · Intake closed</template>
      </p>
      <p v-else-if="panel === 'events' && !canHostEvent" class="event-status">
        Open the car wash to host an event.
      </p>
      <nav v-if="panel !== 'events'" class="categories" aria-label="Catalogue filters">
        <template v-if="panel === 'plan'">
          <button
            v-for="tab in planTabs"
            :key="tab.key"
            :aria-pressed="planTab === tab.key"
            @click="planTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </template>
        <template v-else>
          <button
            v-for="group in categories"
            :key="group"
            :aria-pressed="filter === group"
            @click="filter = group"
          >
            {{ group }}
          </button>
          <button v-if="panel === 'staff' && day >= recruitmentDay" @click="openRecruitment">
            View applicants →
          </button>
          <button v-if="panel === 'recruitment'" @click="panel = 'staff'">← Staff</button>
        </template>
      </nav>
      <div :key="panel + '-' + planTab + '-' + filter" class="tiles">
        <button
          v-for="row in visibleRows"
          :key="row.id"
          class="tile"
          :class="{ locked: row.locked, good: row.good }"
          :aria-pressed="selected?.id === row.id"
          @click="selection = row.id"
        >
          <span class="art" aria-hidden="true">
            <img v-if="row.icon === 'pi-car'" :src="missionCarUrl" alt="" />
            <img v-else-if="row.plot" :src="lotThumbnailUrl" alt="" />
            <img v-else-if="pictures[row.id]" :src="pictures[row.id]" alt="" />
            <CoinIcon v-else-if="row.icon === 'coin'" class="mission-coin" />
            <i v-else-if="row.icon" class="pi mission-icon" :class="row.icon"></i>
          </span>
          <strong>{{ row.title }}</strong>
          <span
            ><i
              v-if="row.locked || row.good"
              class="pi"
              :class="row.locked ? 'pi-lock' : 'pi-check'"
              aria-hidden="true"
            ></i>
            {{ row.status }}</span
          >
        </button>
      </div>
      <section v-if="selected" class="details" aria-live="polite">
        <button
          v-if="selected.plot"
          type="button"
          class="restock-button view-plot"
          @click="viewPlot(selected.id)"
        >
          View lot
        </button>
        <button
          v-if="selected.run"
          class="restock-button"
          :disabled="selected.disabled"
          @click="selected.run()"
        >
          {{ selected.action }}
        </button>
        <h3>{{ selected.title }}</h3>
        <b>{{ selected.status }}</b>
        <p>{{ selected.description }}</p>
        <div v-for="goal in selected.goals" :key="goal.label" class="meter">
          <progress
            :aria-label="goal.label || selected.title"
            :value="Math.min(goal.current, goal.target)"
            :max="goal.target"
          ></progress>
          {{ goal.current }} / {{ goal.target }} {{ goal.label }}
        </div>
      </section>
      <p v-else>No vacancies for unlocked roles.</p>
    </template>

    <footer v-if="panel === 'plan'" class="day-settlement">
      <span>Payroll · {{ balanceFormat.format(payroll) }} coins</span>
      <button
        type="button"
        class="restock-button"
        :disabled="!missionsComplete || coins < payroll || day === progression.length"
        @click="$emit('next-day', day)"
      >
        {{ customersOnSite ? 'Close for the day' : 'Start next day' }}
      </button>
      <p v-if="day === progression.length">Final day reached.</p>
      <p v-else-if="!missionsComplete">Complete the tracked missions to end the day.</p>
      <p v-else-if="coins < payroll">Earn enough coins to cover payroll.</p>
      <p v-else-if="customersOnSite">
        Close intake and finish serving the remaining customers first.
      </p>
    </footer>

    <section v-if="panel === 'reviews'" class="reviews-card" aria-label="Customer feedback">
      <template v-if="reviewCount">
        <div class="review-heading">
          <span class="review-emoji" aria-hidden="true">{{ reviewMood.emoji }}</span>
          <div>
            <h3>Customer happiness</h3>
            <p>{{ reviewMood.label }}</p>
          </div>
          <strong>{{ happiness }}%</strong>
        </div>
        <div class="mission-meter happiness-meter" :class="reviewMood.tone">
          <progress aria-label="Customer happiness" :value="happiness" max="100"></progress>
        </div>
        <div class="review-rating">
          <div
            class="review-stars"
            role="img"
            :aria-label="starRating + ' out of 5 stars'"
            :style="{ '--star-fill': happiness + '%' }"
          >
            <span class="star-row" aria-hidden="true">
              <i v-for="star in 5" :key="star" class="pi pi-star-fill"></i>
            </span>
            <span class="star-row star-row-filled" aria-hidden="true">
              <i v-for="star in 5" :key="star" class="pi pi-star-fill"></i>
            </span>
          </div>
          <strong aria-hidden="true">{{ starRating }} / 5</strong>
          <span>{{ reviewCount }} {{ reviewCount === 1 ? 'review' : 'reviews' }}</span>
        </div>
      </template>
      <p v-else class="reviews-empty">
        Ratings appear after a service finishes or a customer leaves without one.
      </p>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import lotThumbnailUrl from '@/assets/build-thumbnails/lot-shell.png'
import missionCarUrl from '@/assets/cars/compact-hatchback-mission.png'
import logoUrl from '@/assets/Idle Car Wash Empire Logo.png?url'
import CoinIcon from './CoinIcon.vue'
import { buildLockReason, progression, type BuildItem, type RackStock } from './progression'
import type { TrafficStats } from './traffic.js'
import { events, type TrafficEvent } from './events'
import {
  generateApplicants,
  recruitmentDay,
  staffProfile,
  staffRoles,
  type Employee,
} from './staff'

type Management = 'jobs' | 'parts' | 'staff' | 'reviews' | 'build' | 'events'
type Panel = Management | 'plan' | 'recruitment'

const props = defineProps<{
  day: number
  previewMode: boolean
  rewardTool?: 'admin' | 'player'
  staff: Employee[]
  payroll: number
  restockedUnits: number
  customersOnSite: number
  traffic: TrafficStats | null
  canHostEvent?: boolean
  stocks: RackStock[]
  buildings: BuildItem[]
  coins: number
  mechanicalBolts: number
  gameTime: string
  isNight: boolean
}>()
const balanceFormat = new Intl.NumberFormat()
const emit = defineEmits<{
  settings: []
  rewards: []
  restock: [label: string]
  'buy-build': [id: string]
  'host-event': [id: TrafficEvent]
  'view-plot': [id: string]
  hire: [employee: Employee]
  'next-day': [day: number]
  'skip-day': [offset: -1 | 1]
}>()

const navigation: { key: Management; label: string; icon: string; color: string }[] = [
  { key: 'jobs', label: 'Jobs', icon: 'pi-list-check', color: 'mint' },
  { key: 'parts', label: 'Stocks', icon: 'pi-box', color: 'amber' },
  { key: 'staff', label: 'Staff', icon: 'pi-users', color: 'sky' },
  { key: 'reviews', label: 'Reviews', icon: 'pi-star', color: 'coral' },
  { key: 'build', label: 'Build', icon: 'pi-hammer', color: 'amber' },
  { key: 'events', label: 'Events', icon: 'pi-sparkles', color: 'violet' },
]
const quick = [
  { key: 'parts', label: 'Stocks', icon: 'pi-box', color: 'amber' },
  { key: 'staff', label: 'Hire', icon: 'pi-user-plus', color: 'sky' },
] as const
const planTabs = [
  { key: 'missions', label: 'Missions', icon: 'pi-bullseye' },
  { key: 'unlocks', label: 'Unlocks', icon: 'pi-box' },
] as const
const panels = {
  plan: 'Progress',
  recruitment: 'Applicants',
}
function objectiveGoals(text: string) {
  const stats = props.traffic
  if (!stats) return []
  const objective = text.toLowerCase()
  const eventServices = Object.values(stats.byEvent).reduce((total, served) => total + served, 0)
  const countFromText = (value: string) => Number(value.replace(/,/g, ''))
  if (/^activate/.test(objective)) {
    const event = Object.entries(events).find(([, details]) => objective.includes(details.label.toLowerCase()))
    if (event) {
      return [{
        current: Number(Boolean(stats.eventActivations[event[0] as TrafficEvent])),
        target: 1,
        label: 'activation',
      }]
    }
    const count = /\b(two|three|five) different events\b/.exec(objective)
    const targets: Record<string, number> = { two: 2, three: 3, five: 5 }
    const target = targets[count?.[1] ?? '']
    if (target) {
      return [{ current: Object.keys(stats.eventActivations).length, target, label: 'different events' }]
    }
  }
  const servicesDuringEvent = /^complete ([\d,]+) services during the event/.exec(objective)
  if (servicesDuringEvent?.[1]) {
    return [{ current: eventServices, target: countFromText(servicesDuringEvent[1]), label: 'event services' }]
  }
  const eventCustomers = /^serve ([\d,]+) event customers/.exec(objective)
  const eventGoals = eventCustomers?.[1]
    ? [{ current: eventServices, target: countFromText(eventCustomers[1]), label: 'event customers' }]
    : []
  const bayBuild = /^construct bay ([2-4])/.exec(objective)
  const rackBuild = /^purchase an? (.+?) (?:supply )?rack/.exec(objective)
  const buildId = bayBuild?.[1]
    ? 'bay-' + bayBuild[1]
    : rackBuild?.[1]?.replace(' towel', '').replace(/ /g, '-')
  const building = props.buildings.find((item) => item.id === buildId)
  if (building) return [{ current: Number(building.owned), target: 1, label: '' }]
  const count = countFromText
  const coinsGoal = /^earn ([0-9,]+) coins/.exec(objective)
  if (coinsGoal?.[1])
    return [{ current: stats.payments * 100, target: count(coinsGoal[1]), label: '' }]
  const balanceGoal = /^accumulate (?:a balance of )?([0-9,]+) coins/.exec(objective)
  if (balanceGoal?.[1]) return [{ current: props.coins, target: count(balanceGoal[1]), label: '' }]
  const shampooGoal = /^purchase ([0-9,]+) shampoo stocks/.exec(objective)
  if (shampooGoal?.[1])
    return [{ current: props.restockedUnits, target: count(shampooGoal[1]), label: '' }]
  const serviced = /^complete ([0-9,]+) (soaping|waxing|employee-assisted) services/.exec(objective)
  if (serviced?.[1] && serviced[2]) {
    const service = serviced[2]
    const current =
      service === 'employee-assisted'
        ? stats.assistedServices
        : (stats.byService[service === 'soaping' ? 'Soaping' : 'Waxing'] ?? 0)
    return [{ current, target: count(serviced[1]), label: '' }]
  }
  const hireGoal = /^hire (?:the |a )?(first|second|third|fourth) employee/.exec(objective)
  if (hireGoal?.[1]) {
    const slot = ['first', 'second', 'third', 'fourth'].indexOf(hireGoal[1]) + 1
    return [
      {
        current: Number(props.staff.some((member) => member.role === 'wash' + slot)),
        target: 1,
        label: '',
      },
    ]
  }
  const washes = /^wash ([\d,]+) cars/.exec(objective)
  if (washes?.[1]) return [{ current: stats.washed, target: count(washes[1]), label: '' }]
  const payment = /^collect ([\d,]+) (automated )?payments/.exec(objective)
  if (payment?.[1])
    return [
      {
        current: payment[2] ? stats.automatedPayments : stats.payments,
        target: count(payment[1]),
        label: '',
      },
    ]
  const bay = /^serve ([\d,]+) cars in bay (\d+)/.exec(objective)
  if (bay?.[1] && bay[2])
    return [{ current: stats.byBay[Number(bay[2])] ?? 0, target: count(bay[1]), label: '' }]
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
    return [
      ...eventGoals,
      ...types.map((match) => {
        const category = mapType(match[2]!)
        return { current: stats.byType[category] ?? 0, target: count(match[1]!), label: category }
      }),
    ]
  }
  return []
}
const panel = ref<Panel | null>(null)
const planTab = ref<(typeof planTabs)[number]['key']>('missions')
const applicants = ref<Employee[]>([])
let applicantsDay = 0
const hiredEmployee = (role: Employee['role']) =>
  props.staff.find((employee) => employee.role === role)
const availableApplicants = computed(() =>
  applicants.value.filter((candidate) => !hiredEmployee(candidate.role)),
)

function openRecruitment() {
  if (applicantsDay !== props.day) {
    applicants.value = generateApplicants(props.day, props.staff)
    applicantsDay = props.day
  }
  panel.value = 'recruitment'
}
const entry = computed(() => progression[props.day - 1]!)
const starterUnlocks = [
  { title: 'Wash Bay 1', icon: 'pi-car', theme: 'wash-art', preview: false },
  { title: 'Payment Counter', icon: 'pi-desktop', theme: 'counter-art', preview: false },
]
const dayUnlocks = computed(() => {
  if (props.day === 1) return starterUnlocks

  return entry.value.unlock
    .replace(/\. Global speed cap increases.*$/, '')
    .replace(/construction preview and /i, 'construction preview; ')
    .replace(/\.\s*$/, '')
    .split(/\.\s+(?=[A-Z])|; (?=(?:office|premium service packages))/i)
    .map((title) => ({
      title,
      icon: 'pi-box',
      theme: 'general-art',
      preview: /construction preview/i.test(title),
    }))
})
const missions = computed(() =>
  entry.value.objectives.map((label) => ({
    label,
    icon: /\b(coins|payments?)\b/i.test(label)
      ? 'coin'
      : /^(wash|serve)\b|^complete\b.*\bservices?\b/i.test(label)
        ? 'pi-car'
        : 'pi-flag',
    goals: objectiveGoals(label),
  })),
)
const missionsComplete = computed(() => {
  const tracked = missions.value.flatMap((mission) => mission.goals)
  return tracked.length > 0 && tracked.every((goal) => goal.current >= goal.target)
})
const panelTitle = computed(() => {
  if (!panel.value) return ''
  return (
    navigation.find((item) => item.key === panel.value)?.label ??
    panels[panel.value as keyof typeof panels]
  )
})
const bayCount = computed(
  () => props.buildings.filter((item) => item.bay && item.owned && props.day >= item.day).length,
)
type Listing = {
  id: string
  title: string
  group: string
  status: string
  description: string
  icon?: string
  plot?: boolean
  locked?: boolean
  good?: boolean
  goals?: { label: string; current: number; target: number }[]
  action?: string
  disabled?: boolean
  run?: () => void
}
// The render filename matches the bay or rack ID used by the catalogue.
const catalogueThumbnails = import.meta.glob<string>(
  ['../../assets/racks/thumbnails/*.png', '../../assets/build-thumbnails/bay-*.png'],
  { eager: true, import: 'default', query: '?url' },
)
const pictures = Object.fromEntries(
  Object.entries(catalogueThumbnails).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.png'.length),
    url,
  ]),
)
const isCatalogue = computed(() => !!panel.value && panel.value !== 'reviews')
const rows = computed<Listing[]>(() => {
  const { day, coins, payroll } = props
  const amount = (n: number) => balanceFormat.format(n) + ' coins'
  switch (panel.value) {
    case 'events':
      return Object.entries(events).map(([id, event]) => {
        const locked = day < event.day
        const running = props.traffic?.activeEvent === id
        return {
          id,
          title: event.label,
          group: 'Events',
          icon: 'pi-sparkles',
          locked,
          good: running,
          status: locked ? 'Day ' + event.day : running ? 'Active' : amount(event.price),
          description: event.description + ' Up to ' + event.arrivals + ' arrivals per event.',
          action: running ? 'Active' : 'Host · ' + amount(event.price),
          disabled: locked || !props.canHostEvent || Boolean(props.traffic?.activeEvent) || coins < event.price,
          run: () => emit('host-event', id as TrafficEvent),
        }
      })
    case 'build':
      return props.buildings.map((item) => {
        const lockReason = buildLockReason(item, day, props.buildings)
        const locked = Boolean(lockReason)
        const short = coins < item.price
        if (item.plot) {
          return {
            id: item.id,
            title: item.label,
            group: 'Lot expansions',
            plot: true,
            locked,
            good: item.owned,
            status: item.owned ? 'Owned' : lockReason || amount(item.price),
            description: item.owned
              ? 'This plot is part of your lot.'
              : 'Widen the lot and open space to build Wash Bay ' + item.plot + '.',
            action: short ? amount(item.price - coins) + ' short' : 'Buy land · ' + amount(item.price),
            disabled: locked || short,
            run: item.owned ? undefined : () => emit('buy-build', item.id),
          }
        }
        return {
          id: item.id,
          title: item.label + (item.bay ? '' : ' rack'),
          group: item.bay ? 'Wash bays' : 'Supply racks',
          locked,
          good: item.owned && !locked,
          status: locked ? lockReason : item.owned ? 'Owned' : amount(item.price),
          description: locked
            ? (day < item.day ? 'Unlocks on ' + lockReason : lockReason) + ' · ' + amount(item.price)
            : item.owned
              ? 'Already built.'
              : item.bay
                ? 'Add a wash bay to serve more cars.'
                : 'Add this supply rack to Stocks.',
          action:
            short && !locked
              ? amount(item.price - coins) + ' short'
              : 'Build · ' + amount(item.price),
          disabled: locked || short,
          run: item.owned ? undefined : () => emit('buy-build', item.id),
        }
      })
    case 'parts':
      return props.stocks.map((r) => {
        const locked = day < r.day
        const ready = r.owned && !locked
        return {
          id: props.buildings.find((b) => !b.bay && b.label === r.label)?.id ?? r.label,
          title: r.label,
          group: ready ? 'Owned' : locked ? 'Locked' : 'Available',
          locked,
          good: ready && r.units > 0,
          status: locked
            ? 'Day ' + r.day
            : ready
              ? r.units + ' / ' + r.capacity + ' left'
              : 'Available in Build',
          description: locked
            ? 'Unlocks on Day ' + r.day
            : ready
              ? r.units >= r.capacity
                ? 'Rack full.'
                : 'Restock supplies for the next wash.'
              : 'Purchase this rack in Build.',
          goals: ready ? [{ label: 'units', current: r.units, target: r.capacity }] : [],
          action: r.restockSeconds > 0 ? r.restockSeconds + 's' : 'Restock',
          disabled: r.units >= r.capacity || r.restockSeconds > 0,
          run: ready ? () => emit('restock', r.label) : undefined,
        }
      })
    case 'staff':
      return staffRoles.map((role) => {
        const employee = hiredEmployee(role.id)
        const locked = day < role.day
        const group = locked ? 'Locked' : employee ? 'Hired' : 'Available'
        return {
          id: role.id,
          title: role.label,
          group,
          locked,
          good: !!employee,
          status: locked ? 'Day ' + role.day : (employee?.name ?? group),
          description:
            (day < recruitmentDay ? 'Recruitment opens on Day ' + recruitmentDay + '. ' : '') +
            group +
            ' · ' +
            amount(employee?.salary ?? role.pay) +
            '/day',
        }
      })
    case 'recruitment':
      return availableApplicants.value.map((c) => {
        const profile = staffProfile(c)
        const disabled = coins < payroll + c.salary
        const group = staffRoles.find((r) => r.id === c.role)!.label
        return {
          id: c.role + c.name,
          title: c.name,
          group,
          status: amount(c.salary) + '/day',
          description:
            group +
            ' · ' +
            profile.action +
            ' in ' +
            profile.seconds +
            's. ' +
            profile.quip +
            (disabled ? ' Cover a full day of payroll to hire.' : ''),
          disabled,
          action: 'Hire',
          run: () => emit('hire', c),
        }
      })
    case 'plan':
      if (planTab.value === 'unlocks')
        return dayUnlocks.value.map((u) => ({
          id: u.title,
          title: u.title,
          group: 'Unlocks',
          good: !u.preview,
          status: u.preview ? 'Preview' : 'Unlocked',
          description:
            'Day ' +
            day +
            ' · Speed cap level ' +
            entry.value.speedCap +
            (day === 1
              ? ' · Wash and soap cars, collect payments and restock shampoo manually. Up to three cars can wait.'
              : ''),
        }))
      break
    case 'jobs':
      break
    default:
      return []
  }
  return missions.value.map((m) => {
    const good = m.goals.length > 0 && m.goals.every((g) => g.current >= g.target)
    const group = good ? 'Complete' : m.goals.length ? 'In progress' : 'Preview'
    return {
      id: m.label,
      title: m.label,
      icon: m.icon,
      group,
      good,
      status: group,
      goals: m.goals,
      description: 'Day ' + day + ' objective',
    }
  })
})
const selection = ref('')
const filter = ref('All')
const categories = computed(() => ['All', ...new Set(rows.value.map((row) => row.group))])
watch([panel, planTab], () => {
  filter.value = 'All'
  selection.value = ''
})
watch(categories, (groups) => {
  if (!groups.includes(filter.value)) filter.value = 'All'
})
const visibleRows = computed(() =>
  rows.value.filter((row) => filter.value === 'All' || row.group === filter.value),
)
const selected = computed(
  () => visibleRows.value.find((row) => row.id === selection.value) ?? visibleRows.value[0],
)
const reviewCount = computed(() => props.traffic?.reviewCount ?? 0)
const happiness = computed(() => Math.round(props.traffic?.reviewScore ?? 0))
const starRating = computed(() => ((props.traffic?.reviewScore ?? 0) / 20).toFixed(1))
const reviewMood = computed(() => {
  if (happiness.value >= 85) return { emoji: '😄', label: 'Happy', tone: 'happy' }
  if (happiness.value >= 60) return { emoji: '😐', label: 'Satisfied', tone: 'okay' }
  return { emoji: '😟', label: 'Unhappy', tone: 'unhappy' }
})

function open(current: Panel) {
  panel.value = panel.value === current ? null : current
}
function viewPlot(id: string) {
  emit('view-plot', id)
  panel.value = null
}

function openRewards() {
  panel.value = null
  emit('rewards')
}

function openSettings() {
  panel.value = null
  emit('settings')
}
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
.currency-balances {
  position: absolute;
  top: 17px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
  margin: 0;
  pointer-events: none;
}
.currency-balance {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 11px;
  color: #132a47;
  background: linear-gradient(#fff, #d9edf7);
  border: 1px solid #fff;
  border-radius: 12px;
  box-shadow:
    0 3px 0 #203e628a,
    0 5px 16px #1227444f;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 750;
}
.currency-balance dt {
  display: flex;
  align-items: center;
  gap: 6px;
}
.currency-balance dd {
  margin: 0;
  font-size: 15px;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
}
.bolt-icon {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%);
  background: #68869d;
}
.bolt-icon::after {
  width: 7px;
  height: 7px;
  background: #e8f4fa;
  border-radius: 50%;
  content: '';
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
.day-step {
  display: grid;
  place-items: center;
  flex: none;
  width: 31px;
  min-height: 33px;
  color: #163f6d;
  background: #d6efff;
  border-radius: 8px;
}
.day-step:disabled {
  opacity: 0.4;
}
.day-chip .preview-badge {
  padding: 1px 4px;
  color: #523200;
  background: #ffdc74;
  border-radius: 5px;
  font-size: 10px;
}
.day-clock {
  padding-left: 7px;
  border-left: 1px solid #75bedc;
  font-variant-numeric: tabular-nums;
}
.day-chip i {
  color: #a4530b;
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
.violet {
  background: #d7c4ff;
}
.event-status {
  padding: 6px 3px;
  font-weight: 850;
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
.drawer header {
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
.drawer p {
  margin: 9px 0 0;
}
.drawer.progress-drawer {
  top: 121px;
  right: auto;
  left: 50%;
  transform: translateX(-50%);
  width: min(570px, calc(100% - 28px));
  max-height: calc(100dvh - 178px);
  padding: 0 12px 13px;
  color: #142d52;
  background: linear-gradient(#bce8ff, #80b9ec);
  border: 3px solid #98deff;
  border-bottom: 6px solid #ffc63b;
  border-radius: 24px;
  box-shadow:
    0 6px 0 #955510,
    0 12px 30px #06204c80;
}
.progress-drawer header {
  min-height: 68px;
  margin: 0 -12px 10px;
  padding: 8px 13px;
  color: #fff;
  background:
    radial-gradient(circle at 69% 23%, #c4f8ff 0 4px, transparent 5px),
    radial-gradient(circle at 73% 66%, #70deff 0 9px, transparent 10px),
    radial-gradient(circle at 80% 25%, #92e6ff 0 6px, transparent 7px),
    linear-gradient(145deg, #38bfff, #1454bc 68%, #143d8b);
  border-bottom: 3px solid #63cfff;
}
.progress-drawer h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #fff;
  font-size: clamp(22px, 5vw, 32px);
  font-weight: 950;
  text-shadow: 0 3px #102b61;
}
.progress-emblem,
.mission-icon {
  display: grid;
  flex: none;
  place-items: center;
  border: 2px solid #f7fcff;
  box-shadow:
    0 3px #2764a875,
    inset 0 1px #fff9;
}
.progress-emblem {
  width: 39px;
  height: 39px;
  transform: rotate(-9deg);
  color: #173c79;
  background: linear-gradient(#fff9d5, #ffc746);
  border-color: #ffeaa2;
  border-radius: 11px;
}
.progress-emblem i {
  font-size: 20px;
}
.progress-drawer header button {
  display: grid;
  flex: none;
  place-items: center;
  width: 39px;
  height: 39px;
  color: #fff;
  background: linear-gradient(#ff7187, #d71950);
  border: 2px solid #ffa3b5;
  border-radius: 50%;
  box-shadow: 0 3px #81143e;
}
.reviews-card {
  padding: 14px;
  color: #142d52;
  background: linear-gradient(#f3fbff, #d8edff);
  border: 2px solid #fff;
  border-radius: 14px;
  box-shadow: 0 3px #6094ca;
}
.review-heading {
  display: flex;
  align-items: center;
  gap: 9px;
}
.review-emoji {
  font-size: 28px;
  line-height: 1;
}
.review-heading h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 900;
}
.review-heading p {
  margin: 0;
  color: #31567b;
  font-size: 12px;
}
.review-heading strong {
  margin-left: auto;
  font-size: 19px;
  font-variant-numeric: tabular-nums;
}
.happiness-meter {
  margin-top: 8px;
}
.happiness-meter.okay progress::-webkit-progress-value {
  background: #ffc457;
}
.happiness-meter.okay progress::-moz-progress-bar {
  background: #ffc457;
}
.happiness-meter.unhappy progress::-webkit-progress-value {
  background: #f47778;
}
.happiness-meter.unhappy progress::-moz-progress-bar {
  background: #f47778;
}
.review-rating {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 9px;
  margin-top: 12px;
}
.review-rating > span {
  margin-left: auto;
  color: #31567b;
  font-size: 12px;
}
.review-stars {
  position: relative;
  color: #97b3cf;
}
.star-row {
  display: flex;
  gap: 3px;
}
.star-row i {
  font-size: 17px;
}
.star-row-filled {
  position: absolute;
  inset: 0;
  color: #e7910d;
  clip-path: inset(0 calc(100% - var(--star-fill)) 0 0);
}
.reviews-card .reviews-empty {
  margin: 0;
}
.recruitment-action {
  margin-bottom: 9px;
}
.untracked-mission {
  display: block;
  color: #416486;
}
.day-settlement {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 5px 10px;
  margin-top: 12px;
  padding: 8px 10px;
  color: #143558;
  background: #e3f3ff;
  border-radius: 10px;
  font-weight: 750;
}
.day-settlement p {
  flex-basis: 100%;
  margin: 0;
  font-size: 12px;
  font-weight: 600;
}
.restock-button {
  min-width: 66px;
  padding: 6px 8px;
  color: #442600;
  background: linear-gradient(#fff27b, #ffb321);
  border: 2px solid #fff2aa;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 850;
}
.restock-button:disabled {
  color: #3e5871;
  background: #dceaf7;
  border-color: #f3faff;
}
.unlock-speed {
  color: #234878;
  font-size: 12px;
  font-weight: 750;
}
@media (max-width: 1240px) {
  .currency-balances {
    top: 71px;
  }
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
    top: 112px;
  }
  .utilities button {
    width: 35px;
    height: 35px;
  }
  .drawer {
    top: 155px;
    max-height: calc(100dvh - 207px);
  }
  .drawer.progress-drawer {
    top: 155px;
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
  .quick-actions {
    right: 9px;
    bottom: 9px;
  }
  .quick-actions button {
    width: 55px;
    font-size: 11px;
  }
}
@media (max-width: 380px) {
  .brand {
    width: 60px;
  }
  .day-chip {
    gap: 5px;
    padding-inline: 7px;
  }
}
.drawer.catalogue {
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 20;
  width: min(890px, 96%);
  height: min(790px, 94dvh);
  max-height: 96%;
  display: flex;
  flex-direction: column;
  scrollbar-color: #2574c5 #d8edff;
}
.catalogue > * {
  flex: none;
}
.catalogue header {
  margin-bottom: 0;
}
.catalogue h2 {
  font-size: clamp(18px, 4vw, 32px);
}
@media (max-width: 480px) {
  .catalogue .progress-emblem {
    display: none;
  }
  .catalogue header {
    padding-inline: 8px;
  }
}
.categories button,
.tile {
  background: none;
  border: none;
  box-shadow: none;
  color: inherit;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
  border-radius: 0;
}

.balance {
  margin-left: auto;
  color: #fff3aa;
  font-weight: 900;
}
.categories {
  display: flex;
  overflow-x: auto;
  margin: 8px 0;
  border-bottom: 2px solid #246ab2;
}
.categories button {
  flex: 1 0 auto;
  padding: 9px 12px;
  border-radius: 5px 5px 0 0;
}
.categories button[aria-pressed='true'] {
  background: linear-gradient(#2487dc, #1454bc);
  color: white;
}
.catalogue .tiles {
  flex: 1 1 145px;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: max-content;
  align-content: start;
  gap: 10px 8px;
  padding: 8px 4px;
  scroll-padding-block: 8px;
  scrollbar-color: #2574c5 #d8edff;
}
.tile {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: max-content;
  align-content: start;
  justify-items: center;
  gap: 3px;
  min-width: 0;
  min-height: 145px;
  padding: 10px 7px 14px;
  background: linear-gradient(#f3fbff, #d8edff);
  border: 2px solid #f9feff;
  border-radius: 14px;
  box-shadow: 0 3px #6094ca;
  overflow-wrap: anywhere;
  text-align: center;
}
.art {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: clamp(54px, 10dvh, 90px);
  overflow: hidden;
}
.mission-coin {
  --coin-size: 46px;
}
.mission-icon {
  width: 46px;
  height: 46px;
  font-size: 24px;
  color: #173c79;
  background: linear-gradient(#e6faff, #8edbff);
  border-radius: 12px;
}
.art img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.tile:hover,
.categories button:hover:not([aria-pressed='true']) {
  background: #c2eaff;
}
.tile[aria-pressed='true'] {
  outline: 3px solid #1454bc;
  outline-offset: -5px;
  border-radius: 14px;
  background: #b6e7ff;
}
.tile:focus-visible {
  outline: 3px solid #092950;
  outline-offset: -4px;
}
.tile span:last-child {
  color: #1454ac;
  font-size: 0.91em;
}
.tile.good span,
.details b {
  color: #16604d;
}
.tile.locked,
.tile.locked span {
  color: #50647e;
}
.details {
  margin-top: 10px;
  padding: 10px;
  background: #e3f3ff;
  border: 2px solid #f9feff;
  border-radius: 12px;
}
.details h3 {
  margin: 0 0 3px;
  font-size: 1.3em;
}
.catalogue p {
  margin: 4px 0;
  color: #234878;
  font-size: 0.93em;
}
.details button {
  float: right;
  margin-left: 8px;
}
.view-plot {
  color: #173c79;
  background: linear-gradient(#eefaff, #a8dfff);
  border-color: #f5fcff;
}
.catalogue .restock-button {
  padding: 10px;
  font-size: inherit;
}
.meter progress {
  accent-color: #186651;
  width: min(42%, 220px);
  vertical-align: middle;
}
@media (max-width: 680px) {
  .catalogue .tiles {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .drawer.catalogue {
    font-size: 14px;
  }
}
@media (max-width: 480px) {
  .catalogue .tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
