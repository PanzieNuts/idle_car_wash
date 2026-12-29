import { http } from '@/shared/configuration/http'

export interface RewardOption {
  id: string
  label: string
  description: string
  pending: boolean
}

export interface RewardRequestRow {
  id: number
  player: { id: number; name: string; email: string } | null
  reward: string
  created_at: string
  reviewed_at: string | null
}

export interface PlayerRow {
  id: number
  name: string
  email: string
  created_at: string | null
  reported_coins: number | null
  coins_reported_at: string | null
}

export interface RewardPage<Row> {
  data: Row[]
  current_page: number
  last_page: number
}

export const rewardsService = {
  list() {
    return http.get<{ rewards: RewardOption[] }>('/rewards')
  },
  request(reward: string) {
    return http.post('/rewards/requests', { reward })
  },
  reportCoins(coins: number) {
    return http.put('/player/coins', { coins })
  },
  requests(page: number) {
    return http.get<RewardPage<RewardRequestRow>>('/admin/reward-requests', { params: { page } })
  },
  players(page: number) {
    return http.get<RewardPage<PlayerRow>>('/admin/players', { params: { page } })
  },
  review(id: number) {
    return http.patch('/admin/reward-requests/' + id + '/review')
  },
}
