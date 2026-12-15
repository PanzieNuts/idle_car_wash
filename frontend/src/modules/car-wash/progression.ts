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
