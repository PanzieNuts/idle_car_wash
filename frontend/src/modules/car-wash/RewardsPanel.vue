<template>
  <dialog ref="modal" class="reward-panel" aria-labelledby="reward-panel-title" @close="emit('close')">
    <header>
      <h2 id="reward-panel-title">{{ mode === 'admin' ? 'Admin' : 'Rewards' }}</h2>
      <button type="button" class="close" aria-label="Close" @click="modal?.close()">
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
    </header>

    <div class="sheet">
      <nav v-if="mode === 'admin'" class="tabs" aria-label="Admin views">
        <button type="button" :aria-pressed="tab === 'requests'" :disabled="loading || submitting !== null" @click="chooseTab('requests')">
          Payment requests
        </button>
        <button type="button" :aria-pressed="tab === 'players'" :disabled="loading || submitting !== null" @click="chooseTab('players')">
          Players
        </button>
      </nav>

      <p v-if="error" class="message error" role="alert">{{ error }}</p>
      <p v-if="notice" class="message" role="status">{{ notice }}</p>
      <p v-if="loading" class="message" role="status">Loading…</p>
      <button v-if="loadFailed" type="button" class="action" @click="load(page)">Try again</button>

      <ul v-if="mode === 'player'" class="reward-list">
        <li v-for="reward in rewards" :key="reward.id" class="reward">
          <div>
            <h3>{{ reward.label }}</h3>
            <p>{{ reward.description }}</p>
          </div>
          <button
            type="button"
            class="action"
            :disabled="reward.pending || submitting !== null"
            :aria-label="reward.pending ? reward.label + ' pending review' : 'Request ' + reward.label"
            @click="requestReward(reward)"
          >
            {{ reward.pending ? 'Pending review' : submitting === reward.id ? 'Sending…' : 'Request' }}
          </button>
        </li>
      </ul>

      <template v-else-if="tab === 'requests'">
        <div v-if="requests.length" class="table-wrap">
          <table aria-label="Payment requests">
            <thead><tr><th>Player</th><th>Reward</th><th>Requested</th><th>Status</th></tr></thead>
            <tbody>
              <tr v-for="request in requests" :key="request.id">
                <td>
                  <strong>{{ request.player?.name ?? 'Deleted account' }}</strong>
                  <span v-if="request.player" class="secondary">{{ request.player.email }}</span>
                </td>
                <td>{{ request.reward }}</td>
                <td>{{ dateLabel(request.created_at) }}</td>
                <td>
                  <span :class="['status', { pending: !request.reviewed_at }]">
                    {{ request.reviewed_at ? 'Reviewed' : 'Pending' }}
                  </span>
                  <button
                    v-if="!request.reviewed_at"
                    type="button"
                    class="action review"
                    :disabled="submitting !== null"
                    :aria-label="'Mark ' + request.reward + ' request from ' + (request.player?.name ?? 'deleted account') + ' reviewed'"
                    @click="reviewRequest(request)"
                  >
                    Mark reviewed
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else-if="!loading && !loadFailed" class="message">No reward requests yet.</p>
      </template>

      <template v-else>
        <div v-if="players.length" class="table-wrap">
          <table aria-label="Players">
            <thead><tr><th>Player</th><th>Joined</th><th>Reported coins</th><th>Last reported</th></tr></thead>
            <tbody>
              <tr v-for="player in players" :key="player.id">
                <td><strong>{{ player.name }}</strong><span class="secondary">{{ player.email }}</span></td>
                <td>{{ dateLabel(player.created_at) }}</td>
                <td>{{ player.reported_coins === null ? '—' : coinsFormat.format(player.reported_coins) }}</td>
                <td>{{ dateLabel(player.coins_reported_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else-if="!loading && !loadFailed" class="message">No player accounts yet.</p>
      </template>

      <footer v-if="mode === 'admin' && lastPage > 1" class="pagination">
        <button type="button" :disabled="page <= 1 || loading || submitting !== null" @click="load(page - 1)">Previous</button>
        <span>Page {{ page }} of {{ lastPage }}</span>
        <button type="button" :disabled="page >= lastPage || loading || submitting !== null" @click="load(page + 1)">Next</button>
      </footer>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { rewardsService, type PlayerRow, type RewardOption, type RewardRequestRow } from './rewards.service'

const props = defineProps<{ mode: 'admin' | 'player' }>()
const emit = defineEmits<{ close: [] }>()
type AdminTab = 'requests' | 'players'
const modal = ref<HTMLDialogElement>()
const tab = ref<AdminTab>('requests')
const rewards = ref<RewardOption[]>([])
const requests = ref<RewardRequestRow[]>([])
const players = ref<PlayerRow[]>([])
const page = ref(1)
const lastPage = ref(1)
const loading = ref(false)
const loadFailed = ref(false)
const submitting = ref<string | number | null>(null)
const error = ref('')
const notice = ref('')
const coinsFormat = new Intl.NumberFormat()
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function dateLabel(value: string | null) {
  return value ? dateFormat.format(new Date(value)) : '—'
}

async function load(targetPage = 1) {
  if (loading.value) return
  loading.value = true
  loadFailed.value = false
  error.value = ''
  try {
    if (props.mode === 'player') {
      const { data } = await rewardsService.list()
      rewards.value = data.rewards
    } else if (tab.value === 'requests') {
      const { data } = await rewardsService.requests(targetPage)
      requests.value = data.data
      page.value = data.current_page
      lastPage.value = data.last_page
    } else {
      const { data } = await rewardsService.players(targetPage)
      players.value = data.data
      page.value = data.current_page
      lastPage.value = data.last_page
    }
  } catch {
    error.value = 'Could not load this list.'
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

function chooseTab(next: AdminTab) {
  if (tab.value === next) return
  tab.value = next
  page.value = 1
  lastPage.value = 1
  notice.value = ''
  void load()
}

async function requestReward(reward: RewardOption) {
  if (reward.pending || submitting.value !== null) return
  submitting.value = reward.id
  error.value = ''
  notice.value = ''
  try {
    await rewardsService.request(reward.id)
    reward.pending = true
    notice.value = reward.label + ' request sent for review.'
  } catch {
    error.value = 'Could not send the request. Please try again.'
  } finally {
    submitting.value = null
  }
}

async function reviewRequest(request: RewardRequestRow) {
  if (request.reviewed_at || submitting.value !== null) return
  submitting.value = request.id
  error.value = ''
  notice.value = ''
  try {
    await rewardsService.review(request.id)
    await load(page.value)
    notice.value = 'Request marked reviewed.'
  } catch {
    error.value = 'Could not update the request.'
  } finally {
    submitting.value = null
  }
}

onMounted(() => {
  modal.value?.showModal()
  void load()
})
</script>

<style scoped>
.reward-panel {
  width: min(800px, 94vw);
  max-height: 90dvh;
  margin: auto;
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
  border: 3px solid #2464ac;
  border-radius: 22px;
  background: linear-gradient(#f3fbff, #d1ebff);
  color: #153553;
  font: inherit;
  box-shadow: 0 6px #153c78, 0 18px 60px #071f5090;
}
.reward-panel::backdrop {
  background: #091e4b9c;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px clamp(14px, 4vw, 24px);
  color: #fff;
  background: linear-gradient(135deg, #2789e2, #18499e);
  border-bottom: 2px solid #94deff;
}
h2, h3, p {
  margin: 0;
}
h2 {
  font-size: clamp(24px, 5vw, 32px);
  font-weight: 900;
}
h3 {
  font-size: 1rem;
  font-weight: 850;
}
.sheet {
  padding: 16px clamp(12px, 3vw, 22px) 20px;
}
button {
  min-height: 40px;
  padding: 6px 14px;
  border: 1px solid #92bfe9;
  border-radius: 10px;
  background: #e4f4ff;
  color: #17487f;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
button:disabled {
  opacity: 0.66;
  cursor: default;
}
button:focus-visible {
  outline: 3px solid #0b4a99;
  outline-offset: 2px;
}
.close {
  width: 40px;
  padding: 0;
  color: #fff;
  background: #d82956;
  border-color: #ff87a3;
  border-radius: 50%;
}
.action, .tabs button[aria-pressed='true'] {
  color: #fff;
  background: linear-gradient(#267dc9, #1557a6);
  border-color: #1c60a7;
}
.tabs, .pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.tabs {
  margin-bottom: 14px;
}
.pagination {
  justify-content: space-between;
  margin-top: 14px;
}
.reward-list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.reward {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px;
  border: 1px solid #b0d5f2;
  border-radius: 12px;
  background: #f7fcff;
}
.reward p, .secondary {
  color: #3a5875;
  font-size: 0.9rem;
}
.table-wrap {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  background: #f7fcff;
}
th, td {
  padding: 10px;
  border-bottom: 1px solid #c6def3;
  text-align: left;
  vertical-align: top;
}
th {
  color: #163e6d;
  background: #dcefff;
}
.secondary {
  display: block;
  overflow-wrap: anywhere;
}
.status {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 10px;
  color: #165642;
  background: #d0eee2;
  white-space: nowrap;
}
.status.pending {
  color: #6f4700;
  background: #ffebad;
}
.review {
  display: block;
  margin-top: 6px;
  white-space: nowrap;
}
.message {
  margin: 0 0 12px;
}
.error {
  color: #94203b;
}
</style>
