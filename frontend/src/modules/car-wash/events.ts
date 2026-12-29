export const events = {
  rush: {
    label: 'Customer Rush',
    day: 5,
    price: 300,
    arrivals: 8,
    description: 'Host a rush of regular customers, with extra visits from the vehicles in today’s missions.',
    models: [],
  },
  rain: {
    label: 'Rainy Day Rush',
    day: 39,
    price: 700,
    arrivals: 10,
    description: 'Bring in a larger wave of cars ready to wash off the rain.',
    models: [],
  },
  club: {
    label: 'Car Club Meet',
    day: 60,
    price: 1000,
    arrivals: 12,
    description: 'Bring rare sports cars to the wash for Car Club Meet missions.',
    models: [4, 5, 6],
  },
  vip: {
    label: 'VIP Customer',
    day: 76,
    price: 1500,
    arrivals: 12,
    description: 'Bring rare VIP luxury cars needed for VIP missions.',
    models: [7, 8, 12],
  },
  convention: {
    label: 'Luxury Car Convention',
    day: 84,
    price: 2000,
    arrivals: 14,
    description: 'Bring rare exotic cars to the wash for convention missions.',
    models: [9, 10, 11],
  },
}

export type TrafficEvent = keyof typeof events
