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
      <dt><span class="coin-icon" aria-hidden="true">$</span> Coins</dt> 12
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
    <button type="button" aria-label="Overview" title="Overview" @click="open('overview')">
      <i class="pi pi-chart-bar" aria-hidden="true"></i>
    </button>
    <button type="button" aria-label="Progress" title="Progress" @click="open('plan')">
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

  <section
    v-if="panel"
    class="drawer"
    :class="{
      'progress-drawer':
        panel === 'plan' ||
        panel === 'jobs' ||
        panel === 'parts' ||
        panel === 'staff' ||
        panel === 'recruitment' ||
        panel === 'reviews' ||
        panel === 'build',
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
        {{ panelTitle }}
      </h2>
      <button type="button" aria-label="Close panel" @click="panel = null">
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
    </header>

    <template v-if="panel === 'plan' || panel === 'jobs'">
      <div v-if="panel === 'plan'" class="mission-tabs" aria-label="Mission panel views">
        <button
          v-for="tab in planTabs"
          :key="tab.key"
          type="button"
          :aria-pressed="planTab === tab.key"
          @click="planTab = tab.key"
        >
          <i class="pi" :class="tab.icon" aria-hidden="true"></i> {{ tab.label }}
        </button>
      </div>
      <ul v-if="panel === 'jobs' || planTab === 'missions'" class="mission-list">
        <li v-for="mission in missions" :key="mission.label">
          <span
            class="mission-icon"
            :class="{ 'payment-icon': mission.icon === 'pi-credit-card' }"
            aria-hidden="true"
          >
            <i class="pi" :class="mission.icon"></i>
          </span>
          <div class="mission-content">
            <span class="mission-label">{{ mission.label }}</span>
            <small v-if="!mission.goals.length" class="untracked-mission">Preview objective</small>
            <div v-for="goal in mission.goals" :key="goal.label" class="mission-meter">
              <progress
                :aria-label="goal.label || mission.label"
                :max="goal.target"
                :value="Math.min(goal.current, goal.target)"
              ></progress>
              <span aria-hidden="true">
                {{ goal.current }} / {{ goal.target }}{{ goal.label && ' ' + goal.label }}
              </span>
            </div>
          </div>
        </li>
      </ul>
      <section v-else class="unlock-summary" aria-labelledby="day-unlocks-title">
        <h3 id="day-unlocks-title" class="unlock-banner">
          <i class="pi pi-lock-open" aria-hidden="true"></i> Day {{ day }} Unlocks
        </h3>
        <p v-if="day === 1" class="unlock-intro">
          Start washing and soaping cars in your first bay. Collect payments at the counter, restock
          shampoo manually, and queue up to three cars in the waiting area.
        </p>
        <ul class="unlock-grid">
          <li v-for="unlock in dayUnlocks" :key="unlock.title" class="unlock-card">
            <span class="unlock-art" :class="unlock.theme" aria-hidden="true">
              <i class="pi" :class="unlock.icon"></i>
            </span>
            <div>
              <h4>{{ unlock.title }}</h4>
              <span class="unlock-badge" :class="{ 'preview-badge': unlock.preview }">
                <i
                  class="pi"
                  :class="unlock.preview ? 'pi-eye' : 'pi-check'"
                  aria-hidden="true"
                ></i>
                {{ unlock.preview ? 'Preview' : 'Unlocked' }}
              </span>
            </div>
          </li>
        </ul>
        <p class="unlock-speed">Speed cap · Level {{ entry.speedCap }}</p>
      </section>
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

    <template v-if="panel === 'overview'">
      <dl class="stats">
        <div>
          <dt>Current day</dt>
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
      <button type="button" class="panel-action sign-out" @click="$emit('sign-out')">
        Sign out
      </button>
    </template>

    <ul v-else-if="panel === 'parts'" class="panel-item-list">
      <li v-for="rack in stocks" :key="rack.label" class="panel-item-card">
        <span class="mission-icon" aria-hidden="true"><i class="pi pi-box"></i></span>
        <div class="stock-info">
          <strong>{{ rack.label }}</strong>
          <template v-if="rack.owned && day >= rack.day">
            <span>{{ rack.units }} / {{ rack.capacity }} left</span>
            <progress
              :aria-label="rack.label + ' stock remaining'"
              :value="rack.units"
              :max="rack.capacity"
            ></progress>
          </template>
          <span v-else-if="day < rack.day">
            <i class="pi pi-lock" aria-hidden="true"></i> Unlocks Day {{ rack.day }}
          </span>
          <span v-else>Purchase this rack in Build</span>
        </div>
        <button
          v-if="rack.owned && day >= rack.day"
          type="button"
          class="restock-button"
          :aria-label="'Restock ' + rack.label"
          :disabled="rack.units >= rack.capacity || rack.restockSeconds > 0"
          @click="$emit('restock', rack.label)"
        >
          {{ rack.restockSeconds > 0 ? rack.restockSeconds + 's' : 'Restock' }}
        </button>
      </li>
    </ul>

    <template v-else-if="panel === 'staff'">
      <button
        v-if="day >= recruitmentDay"
        class="restock-button recruitment-action"
        type="button"
        @click="openRecruitment"
      >
        <i class="pi pi-user-plus" aria-hidden="true"></i> View applicants
      </button>
      <ul class="panel-item-list">
        <li v-for="item in staffRoles" :key="item.id" class="panel-item-card staff-card">
          <span class="mission-icon" aria-hidden="true"><i class="pi pi-user"></i></span>
          <div class="stock-info">
            <strong>{{ item.label }}</strong>
            <span v-if="hiredEmployee(item.id)">
              {{ hiredEmployee(item.id)?.name }} · {{ hiredEmployee(item.id)?.salary }} coins/day
            </span>
          </div>
          <span class="unlock-badge" :class="{ 'preview-badge': day < item.day }">
            <i class="pi" :class="day < item.day ? 'pi-lock' : 'pi-check'" aria-hidden="true"></i>
            {{
              day < item.day ? 'Day ' + item.day : hiredEmployee(item.id) ? 'Hired' : 'Available'
            }}
          </span>
        </li>
      </ul>
      <p v-if="day < recruitmentDay">Recruitment opens on Day {{ recruitmentDay }}.</p>
    </template>

    <template v-else-if="panel === 'recruitment'">
      <button class="restock-button recruitment-action" type="button" @click="panel = 'staff'">
        <i class="pi pi-arrow-left" aria-hidden="true"></i> Staff
      </button>
      <ul v-if="availableApplicants.length" class="panel-item-list">
        <li
          v-for="candidate in availableApplicants"
          :key="candidate.role + candidate.name"
          class="panel-item-card"
        >
          <span class="mission-icon" aria-hidden="true"><i class="pi pi-user"></i></span>
          <div class="stock-info">
            <strong>{{ candidate.name }}</strong>
            <span>{{ staffRoles.find((role) => role.id === candidate.role)?.label }}</span>
            <span class="applicant-quip">{{ staffProfile(candidate).quip }}</span>
            <span>
              {{ staffProfile(candidate).action }} in {{ staffProfile(candidate).seconds }}s ·
              {{ candidate.salary }} coins/day
            </span>
          </div>
          <button
            class="restock-button"
            type="button"
            :aria-label="'Hire ' + candidate.name"
            :disabled="coins < payroll + candidate.salary"
            @click="$emit('hire', candidate)"
          >
            Hire
          </button>
        </li>
      </ul>
      <p v-else>No vacancies for unlocked roles.</p>
      <p v-if="availableApplicants.some((candidate) => coins < payroll + candidate.salary)">
        You need enough coins to cover a full day’s payroll before hiring.
      </p>
    </template>

    <template v-else-if="panel === 'build'">
      <div class="build-balance">
        <span class="coin-icon" aria-hidden="true">$</span>
        <strong>{{ balanceFormat.format(coins) }} coins</strong>
      </div>
      <section v-for="group in buildGroups" :key="group.label" class="build-group">
        <h3>{{ group.label }}</h3>
        <ul class="panel-item-list">
          <li v-for="item in group.items" :key="item.id" class="panel-item-card">
            <span class="mission-icon" aria-hidden="true">
              <i class="pi" :class="item.bay ? 'pi-car' : 'pi-box'"></i>
            </span>
            <div class="stock-info">
              <strong>{{ item.label }}{{ item.bay ? '' : ' rack' }}</strong>
              <span v-if="day < item.day">Unlocks Day {{ item.day }}</span>
              <span v-else-if="item.owned">Built</span>
              <span v-else-if="coins < item.price"
                >Need {{ balanceFormat.format(item.price - coins) }} more coins</span
              >
            </div>
            <span v-if="day >= item.day && item.owned" class="unlock-badge">
              <i class="pi pi-check" aria-hidden="true"></i> Owned
            </span>
            <button
              v-else
              type="button"
              class="restock-button"
              :aria-label="'Build ' + item.label + ' for ' + item.price + ' coins'"
              :disabled="day < item.day || coins < item.price"
              @click="$emit('buy-build', item.id)"
            >
              <i class="pi" :class="day < item.day ? 'pi-lock' : 'pi-plus'" aria-hidden="true"></i>
              {{ balanceFormat.format(item.price) }}
            </button>
          </li>
        </ul>
      </section>
    </template>

    <section v-else-if="panel === 'reviews'" class="reviews-card" aria-label="Customer feedback">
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
import { computed, ref } from 'vue'
import logoUrl from '@/assets/Idle Car Wash Empire Logo.png?url'
import { progression, type BuildItem, type RackStock } from './progression'
import type { TrafficStats } from './traffic.js'
import {
  generateApplicants,
  recruitmentDay,
  staffProfile,
  staffRoles,
  type Employee,
} from './staff'

type Management = 'jobs' | 'parts' | 'staff' | 'reviews' | 'build'
type Panel = Management | 'plan' | 'overview' | 'settings' | 'recruitment'

const colorMode = defineModel<'vibrant' | 'soft'>('colorMode', { required: true })
const props = defineProps<{
  day: number
  previewMode: boolean
  staff: Employee[]
  payroll: number
  restockedUnits: number
  customersOnSite: number
  traffic: TrafficStats | null
  stocks: RackStock[]
  buildings: BuildItem[]
  coins: number
  mechanicalBolts: number
  gameTime: string
  isNight: boolean
}>()
const balanceFormat = new Intl.NumberFormat()
defineEmits<{
  'reset-camera': []
  'sign-out': []
  restock: [label: string]
  'buy-build': [id: string]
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
  overview: 'Overview',
  settings: 'Settings',
  recruitment: 'Applicants',
}
function objectiveGoals(text: string) {
  const stats = props.traffic
  if (!stats) return []
  const objective = text.toLowerCase()
  const bayBuild = /^construct bay ([2-4])/.exec(objective)
  const rackBuild = /^purchase an? (.+?) (?:supply )?rack/.exec(objective)
  const buildId = bayBuild?.[1]
    ? 'bay-' + bayBuild[1]
    : rackBuild?.[1]?.replace(' towel', '').replace(/ /g, '-')
  const building = props.buildings.find((item) => item.id === buildId)
  if (building) return [{ current: Number(building.owned), target: 1, label: '' }]
  const count = (value: string) => Number(value.replace(/,/g, ''))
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
    return types
      .filter((match) => !/sports|vip|exotic/i.test(match[2]!))
      .map((match) => {
        const category = mapType(match[2]!)
        return { current: stats.byType[category] ?? 0, target: count(match[1]!), label: category }
      })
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
    icon: /^collect/i.test(label)
      ? 'pi-credit-card'
      : /^(wash|serve)/i.test(label)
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
const rackCount = computed(
  () => props.stocks.filter((item) => item.owned && props.day >= item.day).length,
)
const buildGroups = computed(() => [
  { label: 'Wash bays', items: props.buildings.filter((item) => item.bay) },
  { label: 'Supply racks', items: props.buildings.filter((item) => !item.bay) },
])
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
.coin-icon,
.bolt-icon {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
}
.coin-icon {
  color: #623600;
  background: #ffca51;
  border: 2px solid #d98d12;
  border-radius: 50%;
  font-size: 11px;
}
.bolt-icon {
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
.setting-row,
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
.sign-out {
  margin-left: 6px;
}
.panel-action {
  padding: 5px 9px;
  border-radius: 7px;
  background: #dceef8;
}
.drawer p,
.stats {
  margin: 9px 0 0;
}

.stats div {
  padding: 7px 0;
  border-bottom: 1px solid #cde2ee;
}
.stats dd {
  margin: 0;
  font-weight: 850;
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
.mission-tabs {
  display: flex;
  gap: 7px;
  margin-bottom: 11px;
}
.mission-tabs button {
  flex: 1;
  padding: 8px 5px;
  color: #fff;
  background: linear-gradient(#497fbb, #224f8b);
  border: 2px solid #72a4d9;
  border-radius: 11px;
  font-weight: 850;
}
.mission-tabs button[aria-pressed='true'] {
  color: #442600;
  background: linear-gradient(#fff27b, #ffb321);
  border-color: #fff2aa;
  box-shadow: 0 3px #c77b08;
}
.mission-tabs i {
  margin-right: 4px;
}
.mission-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.mission-list li {
  padding: 9px;
  background: linear-gradient(#f3fbff, #d8edff);
  border: 2px solid #f9feff;
  border-radius: 14px;
  box-shadow: 0 3px #6094ca;
}
.mission-list li {
  display: flex;
  align-items: center;
  gap: 9px;
}
.mission-icon {
  width: 38px;
  height: 38px;
  color: #174777;
  background: linear-gradient(#89e2ff, #5a9add);
  border-radius: 11px;
}
.mission-icon.payment-icon {
  color: #07554d;
  background: linear-gradient(#94f0d5, #45c7a4);
}
.mission-content {
  flex: 1;
  min-width: 0;
}
.mission-label {
  font-size: 15px;
  font-weight: 850;
}
.mission-meter {
  position: relative;
  margin-top: 5px;
}
.mission-meter progress {
  display: block;
  width: 100%;
  height: 19px;
  overflow: hidden;
  appearance: none;
  background: #2c476b;
  border: 2px solid #1e3558;
  border-radius: 99px;
}
.mission-meter progress::-webkit-progress-bar {
  background: #2c476b;
}
.mission-meter progress::-webkit-progress-value {
  background: linear-gradient(#92f462, #27a537);
  border-radius: 99px;
}
.mission-meter progress::-moz-progress-bar {
  background: linear-gradient(#92f462, #27a537);
  border-radius: 99px;
}
.mission-meter > span {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 11px;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
  text-shadow:
    0 1px 2px #101e34,
    0 -1px 2px #101e34;
}
.unlock-summary {
  padding: 12px;
  background: linear-gradient(#f4fbff, #d6ebff);
  border: 2px solid #fff;
  border-radius: 16px;
  box-shadow: 0 3px #6094ca;
}
.unlock-banner {
  width: fit-content;
  margin: 0;
  padding: 6px 24px 6px 9px;
  color: #fff;
  background: linear-gradient(112deg, #22558c 0 84%, #f5ab22 85% 91%, #ffd75c 92%);
  border-radius: 9px;
  font-size: 17px;
  font-weight: 900;
}
.unlock-banner i {
  margin-right: 4px;
  color: #ffdb59;
}
.unlock-intro {
  max-width: 50ch;
  font-weight: 650;
}
.unlock-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
  gap: 8px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.unlock-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px;
  color: #13345e;
  background: linear-gradient(#f6fcff, #e0f0ff);
  border: 2px solid #b9d8f4;
  border-radius: 13px;
}
.unlock-card h4 {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 900;
}
.unlock-art {
  display: grid;
  flex: none;
  place-items: center;
  width: 46px;
  height: 46px;
  color: #074788;
  background: linear-gradient(#ecfaff, #82c4f4);
  border: 2px solid #fff;
  border-radius: 11px;
  box-shadow: 0 2px #6ca0ce;
}
.unlock-art i {
  font-size: 23px;
}
.unlock-art.wash-art {
  border-top: 5px solid #2896e4;
}
.unlock-art.counter-art {
  background: linear-gradient(#c6f6ff, #66b8ec);
  border-bottom: 5px solid #2686cf;
}
.unlock-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  color: #fff;
  background: linear-gradient(#26894e, #15753b);
  border-radius: 20px;
  font-size: 11px;
  font-weight: 850;
}
.unlock-badge.preview-badge {
  background: #28619a;
}
.panel-item-list {
  display: grid;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.panel-item-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px;
  background: linear-gradient(#f3fbff, #d8edff);
  border: 2px solid #fff;
  border-radius: 12px;
  box-shadow: 0 3px #6094ca;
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
.build-balance {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 9px;
  color: #523200;
  background: #ffe8a0;
  border-radius: 8px;
}
.build-group h3 {
  margin: 10px 0 5px;
  color: #173f6d;
  font-size: 14px;
  font-weight: 900;
}
.staff-card strong {
  flex: 1;
  min-width: 0;
}
.staff-card .unlock-badge {
  flex: none;
  white-space: nowrap;
}
.stock-info {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 2px;
}
.stock-info span {
  color: #31567b;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.stock-info .applicant-quip {
  font-style: italic;
  font-weight: 750;
}
.stock-info progress {
  width: 100%;
  height: 7px;
  accent-color: #168349;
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
.sign-out {
  margin-left: 6px;
}
.panel-action {
  margin-top: 10px;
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
</style>
