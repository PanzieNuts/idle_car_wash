import type { ModelViewerElement } from '@/shared/configuration/model-viewer'

export type TrafficEvent = '' | 'rush' | 'rain' | 'club' | 'vip' | 'convention'
export interface TrafficStats {
  highway: number
  waiting: number
  washing: number
  washed: number
  payments: number
  automatedPayments: number
  paymentDue: boolean
  byType: Record<string, number>
  byBay: Record<number, number>
  byEvent: Record<string, number>
}
export interface Traffic {
  configure(options: {
    day: number
    objectives: string[]
    event: TrafficEvent
    cashier: boolean
  }): void
  collect(): boolean
  dispose(): void
}
export function createTraffic(
  viewer: ModelViewerElement,
  publish: (stats: TrafficStats) => void,
): Traffic | null
