import type { ModelViewerElement } from '@/shared/configuration/model-viewer'

export type TrafficEvent = '' | 'rush' | 'rain' | 'club' | 'vip' | 'convention'
export interface TrafficStats {
  highway: number
  customers: number
  assistedServices: number
  byService: Record<string, number>
  waiting: number
  washing: number
  washed: number
  payments: number
  automatedPayments: number
  reviewCount: number
  reviewScore: number
  byType: Record<string, number>
  byBay: Record<number, number>
  byEvent: Record<string, number>
}
interface CarMarkerAnchor {
  id: number
  x: number
  y: number
}
interface ServiceMarker extends CarMarkerAnchor {
  kind: 'service'
  name: string
  emoji: string
  supply: string
  seconds: number
  fraction: number
  running: boolean
}
export type CarMarker = ServiceMarker | (CarMarkerAnchor & { kind: 'payment' })
export interface Traffic {
  applyService(id: number): boolean
  configure(options: {
    day: number
    objectives: string[]
    event: TrafficEvent
    cashier: boolean
    washerDelays?: number[]
    cashierSeconds?: number
    open?: boolean
    buildings?: { node: string; bay?: number; installed: boolean }[]
    supplies?: string[]
  }): void
  collect(): boolean
  customerCount(): number
  setNightLighting(level: number): void
  dispose(): void
}
export function createTraffic(
  viewer: ModelViewerElement,
  publish: (stats: TrafficStats) => void,
  options?: {
    onPayment?: () => void
    takeStock?: (label: string) => boolean
    publishMarkers?: (markers: CarMarker[]) => void
    publishGate?: (position: { x: number; y: number } | null) => void
  },
): Traffic | null
