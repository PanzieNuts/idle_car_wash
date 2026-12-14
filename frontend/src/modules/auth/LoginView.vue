<template>
  <main class="min-h-screen w-full flex items-center justify-center bg-slate-900 p-4">
    <div class="w-full max-w-md rounded-2xl bg-slate-800 border border-slate-700 p-8 shadow-xl text-white">
      <h1 class="text-2xl font-bold text-center mb-2">Idle Car Wash</h1>
      <p class="text-sm text-slate-300 text-center mb-6">
        Sign in with Google to save your car wash progress and earnings.
      </p>

      <div v-if="!env.googleClientId" class="rounded-lg bg-amber-500/15 border border-amber-400/40 p-3 text-xs text-amber-200 mb-4">
        Set <code>VITE_GOOGLE_CLIENT_ID</code> in <code>frontend/.env</code> to enable Google Sign-In.
      </div>

      <div v-if="errorMessage" class="rounded-lg bg-red-500/15 border border-red-400/40 p-3 text-xs text-red-200 mb-4">
        {{ errorMessage }}
      </div>

      <div class="flex flex-col items-center gap-3">
        <div ref="googleButtonRef" class="min-h-[44px] flex items-center justify-center" />
        <p v-if="loading" class="text-xs text-slate-300">Signing in…</p>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { env } from '@/shared/configuration/env'
import { TOKEN_KEY } from '@/shared/constant'
import { authService } from './auth.service'

interface GoogleCredentialResponse {
  credential: string
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
  }) => void
  renderButton: (
    parent: HTMLElement,
    options: { theme?: string; size?: string; width?: number },
  ) => void
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId
      }
    }
  }
}

const router = useRouter()
const googleButtonRef = ref<HTMLElement | null>(null)
const loading = ref(false)
const errorMessage = ref('')

async function handleCredentialResponse(response: GoogleCredentialResponse) {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await authService.loginWithGoogle({
      id_token: response.credential,
      device_name: 'web',
    })

    sessionStorage.setItem(TOKEN_KEY, data.token)
    await router.push('/')
  } catch (err: unknown) {
    const axiosMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
    errorMessage.value = axiosMessage || 'Google sign-in failed. Please try again.'
  } finally {
    loading.value = false
  }
}

function initGoogleButton() {
  const googleId = window.google?.accounts?.id
  if (!googleId || !googleButtonRef.value || !env.googleClientId) return

  googleId.initialize({
    client_id: env.googleClientId,
    callback: handleCredentialResponse,
  })

  googleId.renderButton(googleButtonRef.value, {
    theme: 'outline',
    size: 'large',
    width: 320,
  })
}

onMounted(() => {
  if (!env.googleClientId) return

  if (window.google?.accounts?.id) {
    initGoogleButton()
    return
  }

  const existing = document.querySelector<HTMLScriptElement>('script[data-gsi-client]')
  if (existing) {
    existing.addEventListener('load', initGoogleButton, { once: true })
    return
  }

  const script = document.createElement('script')
  script.src = 'https://accounts.google.com/gsi/client'
  script.async = true
  script.defer = true
  script.dataset.gsiClient = ''
  script.addEventListener('load', initGoogleButton, { once: true })
  script.addEventListener(
    'error',
    () => {
      errorMessage.value = 'Could not load Google Sign-In script.'
    },
    { once: true },
  )
  document.head.appendChild(script)
})
</script>
