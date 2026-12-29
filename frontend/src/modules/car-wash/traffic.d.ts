import type { ModelViewerElement } from '@/shared/configuration/model-viewer'
import type { LotPlot } from './progression'

import type { TrafficEvent } from './events'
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
  eventActivations: Partial<Record<TrafficEvent, number>>
  activeEvent: TrafficEvent | ''
  eventArrivalsLeft: number
}
interface CarMarkerAnchor {
  id: number
  x: number
  y: number
}
interface ServiceMarker extends CarMarkerAnchor {
  kind: 'service'
  vehicle?: string
  name: string
  emoji: string
  supply: string
  seconds: number
  fraction: number
  running: boolean
}
export type CarMarker =
  | ServiceMarker
  | (CarMarkerAnchor & { kind: 'payment' })
  | (CarMarkerAnchor & { kind: 'event'; vehicle: string })
export interface Traffic {
  applyService(id: number): boolean
  configure(options: {
    day: number
    objectives: string[]
    cashier: boolean
    washerDelays?: number[]
    cashierSeconds?: number
    open?: boolean
    buildings?: { node: string; bay?: number; installed: boolean }[]
    plotPreviews?: (LotPlot & { x: number; next: boolean })[]
    resumeStats?: TrafficStats
    supplies?: string[]
  }): void
  startEvent(id: TrafficEvent): boolean
  collect(): boolean
  customerCount(): number
  setNightLighting(level: number): void
  dispose(): void
}
export function createTraffic(
  viewer: ModelViewerElement,
  publish: (stats: TrafficStats) => void,
  options?: {
    lotStage?: number
    onPayment?: () => void
    takeStock?: (label: string) => boolean
    publishMarkers?: (markers: CarMarker[]) => void
    publishGate?: (position: { x: number; y: number } | null) => void
  },
): Traffic | null
