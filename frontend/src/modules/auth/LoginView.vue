<template>
  <main class="login-screen">
    <section class="login-card" aria-labelledby="auth-title">
      <img :src="logoUrl" alt="Idle Car Wash Empire" class="login-logo" />
      <h1 id="auth-title">{{ registering ? 'Create an account' : 'Sign in' }}</h1>

      <form @submit.prevent="submit">
        <label v-if="registering">
          Name
          <input v-model.trim="name" type="text" autocomplete="name" required maxlength="255" />
        </label>
        <label>
          Email
          <input v-model.trim="email" type="email" autocomplete="email" required maxlength="255" />
        </label>
        <label>
          Password
          <input
            v-model="password"
            type="password"
            :autocomplete="registering ? 'new-password' : 'current-password'"
            :minlength="registering ? 8 : undefined"
            maxlength="72"
            required
          />
        </label>
        <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
        <button type="submit" class="primary-action" :disabled="loading">
          {{ loading ? 'Please wait…' : registering ? 'Create account' : 'Sign in' }}
        </button>
      </form>

      <button type="button" class="switch-mode" :disabled="loading" @click="switchMode">
        {{ registering ? 'Already have an account? Sign in' : 'New here? Create an account' }}
      </button>
      <div v-if="env.googleClientId" ref="googleButtonRef" class="google-action"></div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isAxiosError } from 'axios'
import logoUrl from '@/assets/Idle Car Wash Empire Logo.png?url'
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
const route = useRoute()
const errorMessage = ref(
  route.query.unavailable ? 'Sign-in is temporarily unavailable. Try again.' : '',
)
const registering = ref(false)
const name = ref('')
const email = ref('')
const password = ref('')

function switchMode() {
  registering.value = !registering.value
  errorMessage.value = ''
  password.value = ''
}

async function submit() {
  loading.value = true
  errorMessage.value = ''
  try {
    const credentials = { email: email.value, password: password.value }
    const { data } = registering.value
      ? await authService.register({ name: name.value, ...credentials })
      : await authService.login(credentials)
    sessionStorage.setItem(TOKEN_KEY, data.token)
    await router.replace('/')
  } catch (error) {
    const message = isAxiosError<{ message?: string }>(error)
      ? error.response?.data?.message
      : undefined
    errorMessage.value = message || 'Could not connect. Please try again.'
  } finally {
    loading.value = false
  }
}

async function handleCredentialResponse(response: GoogleCredentialResponse) {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await authService.loginWithGoogle({
      id_token: response.credential,
      device_name: 'web',
    })

    sessionStorage.setItem(TOKEN_KEY, data.token)
    await router.replace('/')
  } catch (err: unknown) {
    const axiosMessage = (err as { response?: { data?: { message?: string } } })?.response?.data
      ?.message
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
    width: 260,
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

<style scoped>
.login-screen {
  display: grid;
  place-items: center;
  width: 100%;
  min-height: 100dvh;
  padding: 18px;
  color: #142d52;
  background: radial-gradient(ellipse at 50% 0%, #86d9ff, #2678c3 62%, #173e76);
}
.login-card {
  width: min(100%, 390px);
  padding: 20px;
  background: linear-gradient(#f5fbff, #d9edff);
  border: 3px solid #94ddff;
  border-bottom: 6px solid #ffc63b;
  border-radius: 22px;
  box-shadow:
    0 6px #955510,
    0 16px 30px #06204c80;
}
.login-logo {
  display: block;
  width: 145px;
  margin: 0 auto 8px;
}
h1 {
  margin: 0 0 14px;
  text-align: center;
  font-size: 24px;
  font-weight: 900;
}
form,
label {
  display: grid;
  gap: 9px;
}
label {
  gap: 4px;
  font-size: 14px;
  font-weight: 750;
}
input {
  width: 100%;
  padding: 8px 10px;
  background: #fff;
  border: 1px solid #779fcb;
  border-radius: 8px;
  font: inherit;
}
.primary-action {
  margin-top: 4px;
  padding: 9px;
  color: #422500;
  background: linear-gradient(#fff27b, #ffb321);
  border: 2px solid #ffe085;
  border-radius: 10px;
  font-weight: 850;
}
.primary-action:disabled {
  opacity: 0.6;
}
.switch-mode {
  display: block;
  margin: 12px auto 0;
  color: #114e8b;
  font-size: 13px;
  font-weight: 750;
  text-decoration: underline;
}
.auth-error {
  margin: 0;
  color: #a71b3e;
  font-size: 13px;
}
.google-action {
  display: grid;
  justify-content: center;
  margin-top: 12px;
}
</style>
