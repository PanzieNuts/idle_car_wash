import { mount } from '@vue/test-utils'
import { it, expect } from 'vitest'
import Hud from './CarWashHud.vue'
import { lotExpansions, supplyRacks, washBays } from './progression'

it('keeps catalogue actions tied to the selected listing', async () => {
  const w = mount(Hud, {
    props: {
      day: 20,
      previewMode: false,
      staff: [],
      payroll: 0,
      restockedUnits: 0,
      customersOnSite: 0,
      traffic: null,
      coins: 500,
      mechanicalBolts: 0,
      gameTime: '12:00',
      isNight: false,

      stocks: ['Soap', 'Wax'].map((label) => ({
        label,
        owned: true,
        day: 1,
        units: 2,
        capacity: 5,
        restockSeconds: 0,
      })),
      buildings: [
        { label: 'Bay', id: 'bay', day: 1, bay: 2, node: '', price: 800, owned: false },
        { label: 'Oil', id: 'oil', day: 1, node: '', price: 100, owned: false },
      ],
    },
  })
  const click = (selector: string) => w.get(selector).trigger('click')
  const open = (name: string) => click('.management [aria-label="' + name + '"]')
  await open('Stocks')
  expect(w.find('.tile img').exists()).toBe(false)
  await click('.tile:nth-child(2)')
  await click('.details button')
  expect(w.emitted('restock')).toEqual([['Wax']])
  await open('Build')
  expect(w.get('.details button').attributes('disabled')).toBeDefined()
  await click('.categories button:last-child')
  expect(w.findAll('.tile')).toHaveLength(1)
  await click('.details button')
  expect(w.emitted('buy-build')).toEqual([['oil']])
  await open('Staff')
  await click('.categories button:last-child')
  await click('.tile:last-child')
  const name = w.get('.details h3').text()
  await click('.details button')
  expect(w.emitted('hire')?.[0]?.[0]).toMatchObject({ name })
  await open('Jobs')
  expect(w.find('.tile').exists()).toBe(true)
  await click('.day-chip')
  await click('.categories button:last-child')
  expect(w.get('.details').text()).toContain('Speed cap')

  const shampoo = { ...supplyRacks[0]!, owned: true }
  const plots = lotExpansions.map((item) => ({ ...item, owned: false }))
  const bay = { ...washBays[1]!, owned: false, price: 500 }
  await w.setProps({ day: 1, coins: 1000, buildings: [shampoo, bay, ...plots] })
  await open('Build')
  const buildImages = w.findAll('.tile img').map((image) => image.attributes('src'))
  expect(buildImages[0]).toContain('/racks/thumbnails/shampoo.png')
  expect(buildImages[1]).toContain('/build-thumbnails/bay-2.png')
  expect(buildImages).toHaveLength(5)
  expect(buildImages.slice(2).every((url) => url?.includes('/build-thumbnails/lot-shell.png'))).toBe(true)
  await click('.categories button:last-child')
  expect(w.findAll('.tile')).toHaveLength(3)
  expect(w.get('.details').text()).toContain('Bay 2 Plot')
  expect(w.get('.details button:not(.view-plot)').attributes('disabled')).toBeDefined()
  await click('.view-plot')
  expect(w.emitted('view-plot')).toEqual([['bay-2-plot']])

  await open('Build')
  await w.setProps({ day: bay.day, coins: 5000, buildings: [shampoo, bay, ...plots] })
  await click('.categories button:nth-child(3)')
  expect(w.get('.details').text()).toContain('Requires Bay 2 Plot')
  expect(w.get('.details button').attributes('disabled')).toBeDefined()

  await click('.categories button:last-child')
  expect(w.get('.details').text()).toContain('Bay 2 Plot')
  await click('.details button:not(.view-plot)')
  expect(w.emitted('buy-build')).toEqual([['oil'], ['bay-2-plot']])

  plots[0]!.owned = true
  await w.setProps({ buildings: [shampoo, bay, ...plots] })
  await click('.categories button:nth-child(3)')
  expect(w.get('.details button').attributes('disabled')).toBeUndefined()

  await click('.categories button:nth-child(2)')
  const rackImage = w.get('.tile img').attributes('src')
  expect(rackImage).toContain('/racks/thumbnails/shampoo.png')
  await w.setProps({
    stocks: [{
      label: shampoo.label,
      owned: true,
      day: shampoo.day,
      units: 2,
      capacity: 5,
      restockSeconds: 0,
    }],
  })
  await open('Stocks')
  expect(w.get('.tile img').attributes('src')).toBe(rackImage)

  await w.setProps({ rewardTool: 'player' })
  expect(w.find('.utilities [aria-label="Admin"]').exists()).toBe(false)
  await click('.utilities [aria-label="Rewards"]')
  expect(w.emitted('rewards')).toHaveLength(1)
  expect(w.find('.drawer').exists()).toBe(false)

  await w.setProps({ rewardTool: 'admin' })
  expect(w.find('.utilities [aria-label="Rewards"]').exists()).toBe(false)
  await click('.utilities [aria-label="Admin"]')
  expect(w.emitted('rewards')).toHaveLength(2)

  await w.setProps({
    day: 71,
    coins: 2500,
    canHostEvent: true,
    traffic: {
      highway: 0, customers: 0, waiting: 0, washing: 0, washed: 20,
      assistedServices: 0, payments: 12, automatedPayments: 0, reviewCount: 0,
      reviewScore: 0, byService: {}, byType: { 'sports car': 12 }, byBay: {},
      byEvent: { club: 12 }, eventActivations: { club: 1 }, activeEvent: '',
      eventArrivalsLeft: 0,
    },
  })
  expect(w.get('.management button:last-child').attributes('aria-label')).toBe('Events')
  await open('Events')
  const club = w.findAll('.tile').find((tile) => tile.text().includes('Car Club Meet'))
  await club!.trigger('click')
  expect(w.get('.details').text()).toContain('rare sports cars')
  await click('.details button')
  expect(w.emitted('host-event')).toEqual([['club']])

  await open('Jobs')
  const mission = w.findAll('.tile').find((tile) => tile.text().includes('serve 100 sports cars'))
  await mission!.trigger('click')
  const progress = w.get('progress[aria-label="sports car"]')
  expect(progress.attributes('value')).toBe('12')
  expect(progress.attributes('max')).toBe('100')
})
