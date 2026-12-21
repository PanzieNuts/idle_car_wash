export const recruitmentDay = 10

export const staffRoles = [
  { id: 'wash1', label: 'Bay attendant', day: 11, duty: 'wash', pay: 150 },
  { id: 'wash2', label: 'Second bay attendant', day: 17, duty: 'wash', pay: 150 },
  { id: 'cashier', label: 'Office cashier', day: 28, duty: 'cashier', pay: 220 },
  { id: 'wash3', label: 'Third bay attendant', day: 32, duty: 'wash', pay: 150 },
  { id: 'wash4', label: 'Fourth bay attendant', day: 52, duty: 'wash', pay: 150 },
  { id: 'stock', label: 'Inventory assistant', day: 66, duty: 'stock', pay: 180 },
] as const

export type StaffRole = (typeof staffRoles)[number]
export interface Employee {
  role: StaffRole['id']
  name: string
  salary: number
  pace?: 'steady' | 'quick'
}

const profiles = {
  wash: {
    steady: { seconds: 4, quip: 'Measures twice, suds once.' },
    quick: { seconds: 1, quip: 'Thinks a queue is a personal insult.' },
    regular: { seconds: 2, quip: 'Has a towel for every occasion.' },
    action: 'Starts service',
  },
  cashier: {
    steady: { seconds: 7, quip: 'Counts the change and the compliments.' },
    quick: { seconds: 3, quip: 'Taps faster than the card reader beeps.' },
    regular: { seconds: 5, quip: 'Keeps the till in good company.' },
    action: 'Collects payment',
  },
  stock: {
    steady: { seconds: 12, quip: 'Alphabetizes the wax.' },
    quick: { seconds: 6, quip: 'Makes empty shelves a rumor.' },
    regular: { seconds: 10, quip: 'Always checks the back room.' },
    action: 'Refills an empty rack',
  },
} as const

export function staffProfile(employee: Employee) {
  const role = staffRoles.find((item) => item.id === employee.role)!
  const duty = profiles[role.duty]
  const pace = employee.pace === 'quick' || employee.pace === 'steady' ? employee.pace : 'regular'
  return { ...duty[pace], action: duty.action }
}
export function generateApplicants(day: number, staff: Employee[]): Employee[] {
  const names = [
    'Alex',
    'Ari',
    'Bea',
    'Cam',
    'Dani',
    'Eli',
    'Jo',
    'Kai',
    'Lou',
    'Max',
    'Ren',
    'Sam',
  ]
  const applicants: Employee[] = []
  for (const role of staffRoles) {
    if (role.day > day || staff.some((employee) => employee.role === role.id)) continue
    const namesForRole = [...names]
    const paces =
      Math.random() < 0.5 ? (['steady', 'quick'] as const) : (['quick', 'steady'] as const)
    for (const pace of paces) {
      const name = namesForRole.splice(Math.floor(Math.random() * namesForRole.length), 1)[0]!
      applicants.push({
        role: role.id,
        name,
        pace,
        salary: role.pay + (pace === 'quick' ? 40 : 0) + Math.floor(Math.random() * 4) * 10,
      })
    }
  }
  return applicants
}
