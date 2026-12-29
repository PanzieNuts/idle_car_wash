import unlockText from './unlocks.txt?raw'
import missionText from './missions.txt?raw'

const days = 100

function readDays(source: string): Map<number, string> {
  const entries = [...source.matchAll(/^Day (\d+): (.+)$/gm)].map(
    ([, day, content]) => [Number(day), content!.trim()] as const,
  )
  const schedule = new Map(entries)
  if (entries.length !== days || schedule.size !== days) {
    throw new Error('The car wash schedule must include each of the 100 days once.')
  }
  return schedule
}

const unlocks = readDays(unlockText)
const missions = readDays(missionText)

export const progression = Array.from({ length: days }, (_, index) => {
  const day = index + 1
  const unlock = unlocks.get(day)
  const mission = missions.get(day)
  if (unlock === undefined || mission === undefined) throw new Error('Missing schedule day ' + day)
  return {
    day,
    unlock,
    objectives: mission.split(';').map((objective) => objective.trim()),
    speedCap: Math.min(50, 5 + Math.floor(day / 10) * 5),
  }
})

function paragraphs(text: string) {
  return text
    .trim()
    .split(/\r?\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

export const rules = {
  speedAndEvents: paragraphs(unlockText.split('SPEED RULES')[1]!.split('Day 1:')[0]!),
  difficulty: paragraphs(
    missionText
      .split('ADDITIONAL DIFFICULTY MECHANICS')[1]!
      .split('DIFFICULTY AND COMPLETION TIME')[0]!,
  ),
}

export const washBays = [
  { id: 'bay-1', label: 'Wash Bay 1', day: 1, price: 0, bay: 1, node: 'Wash_Bay_1' },
  { id: 'bay-2', label: 'Wash Bay 2', day: 16, price: 2500, bay: 2, node: 'Wash_Bay_2' },
  { id: 'bay-3', label: 'Wash Bay 3', day: 31, price: 6000, bay: 3, node: 'Wash_Bay_3' },
  { id: 'bay-4', label: 'Wash Bay 4', day: 51, price: 12000, bay: 4, node: 'Wash_Bay_4' },
]

export const supplyRacks = [
  { id: 'shampoo', label: 'Car shampoo', day: 1, price: 0, node: 'Shampoo_rack' },
  { id: 'wax', label: 'Car wax', day: 7, price: 600, node: 'Wax_rack' },
  { id: 'engine-oil', label: 'Engine oil', day: 20, price: 1000, node: 'Engine_oil_rack' },
  { id: 'detailing', label: 'Detailing supplies', day: 26, price: 1300, node: 'Detailing_rack' },
  { id: 'tire-shine', label: 'Tire shine', day: 35, price: 1500, node: 'Tire_shine_rack' },
  { id: 'glass-cleaner', label: 'Glass cleaner', day: 40, price: 1700, node: 'Glass_cleaner_rack' },
  {
    id: 'interior-cleaner',
    label: 'Interior cleaner',
    day: 46,
    price: 1900,
    node: 'Interior_cleaner_rack',
  },
  { id: 'brake-fluid', label: 'Brake fluid', day: 54, price: 2200, node: 'Brake_fluid_rack' },
  { id: 'wheel-cleaner', label: 'Wheel cleaner', day: 56, price: 2400, node: 'Wheel_cleaner_rack' },
  { id: 'coolant', label: 'Coolant', day: 58, price: 2600, node: 'Coolant_rack' },
  { id: 'microfiber', label: 'Microfiber towels', day: 61, price: 2800, node: 'Microfiber_rack' },
  { id: 'degreaser', label: 'Degreaser', day: 63, price: 3000, node: 'Degreaser_rack' },
]

export interface LotPlot {
  z: number
  width: number
  depth: number
}

// The starter and full lot models measure 25.6 m and 49.6 m across.
export const starterBayCount = 1
export const starterLotWidth = 25.6
export const lotPlotWidth = 8
export const lotDepth = 23.7
export const lotCenterZ = 0.75

export const lotExpansions = [
  { id: 'bay-2-plot', label: 'Bay 2 Plot', day: 16, price: 2000, plot: 2 },
  { id: 'bay-3-plot', label: 'Bay 3 Plot', day: 31, price: 3500, plot: 3 },
  { id: 'bay-4-plot', label: 'Bay 4 Plot', day: 51, price: 5500, plot: 4 },
]

export function lotWidth(stage: number) {
  return starterLotWidth + lotPlotWidth * stage
}

export function lotPlotBounds(plot: number): LotPlot & { x: number } {
  return {
    x: lotWidth(plot - starterBayCount - 1) - starterLotWidth / 2 + lotPlotWidth / 2,
    z: lotCenterZ,
    width: lotPlotWidth,
    depth: lotDepth,
  }
}

export function buildLockReason(item: BuildItem, day: number, buildings: BuildItem[]) {
  if (day < item.day) return 'Day ' + item.day
  const requiredPlot = item.plot ? item.plot - 1 : item.bay
  if (requiredPlot && requiredPlot > starterBayCount) {
    if (!buildings.some((building) => building.plot === requiredPlot && building.owned))
      return 'Requires Bay ' + requiredPlot + ' Plot'
  }
  return ''
}

export interface BuildItem {
  id: string
  label: string
  day: number
  price: number
  node?: string
  bay?: number
  plot?: number
  owned: boolean
}

export interface RackStock {
  owned: boolean
  label: string
  day: number
  units: number
  capacity: number
  restockSeconds: number
}
