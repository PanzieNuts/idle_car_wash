<template>
  <main class="game-login">
    <div class="login-art">
      <img :src="artworkUrl" alt="Idle Car Wash Empire" class="login-artwork" />
    </div>
    <div class="login-content">
      <section class="login-card" aria-labelledby="auth-title">
        <h1 id="auth-title">{{ registering ? 'Open your car wash' : 'Clock in, Boss!' }}</h1>
        <p class="login-description">
          {{ registering ? 'Create your owner account.' : 'Sign in to run your car wash.' }}
        </p>

        <form @submit.prevent="submit">
          <label v-if="registering" class="login-field">
            Name
            <input v-model.trim="name" type="text" autocomplete="name" required maxlength="255" />
          </label>
          <label class="login-field">
            Email
            <span class="input-shell">
              <i class="pi pi-envelope" aria-hidden="true"></i>
              <input
                v-model.trim="email"
                type="email"
                autocomplete="email"
                required
                maxlength="255"
              />
            </span>
          </label>
          <div class="login-field">
            <label for="login-password">Password</label>
            <div class="password-field input-shell">
              <i class="pi pi-lock" aria-hidden="true"></i>
              <input
                id="login-password"
                v-model="password"
                :type="passwordVisible ? 'text' : 'password'"
                :autocomplete="registering ? 'new-password' : 'current-password'"
                :minlength="registering ? 8 : undefined"
                maxlength="72"
                required
              />
              <button
                class="password-toggle"
                type="button"
                :aria-label="passwordVisible ? 'Hide password' : 'Show password'"
                @click="passwordVisible = !passwordVisible"
              >
                <i
                  :class="passwordVisible ? 'pi pi-eye-slash' : 'pi pi-eye'"
                  aria-hidden="true"
                ></i>
              </button>
            </div>
          </div>
          <p v-if="errorMessage" class="login-message" role="alert">{{ errorMessage }}</p>
          <button type="submit" class="login-submit" :disabled="loading">
            <i class="pi pi-play" aria-hidden="true"></i>
            {{ loading ? 'Please waitâ€¦' : registering ? 'Create account' : 'Start shift' }}
          </button>
        </form>

        <div v-if="env.googleClientId" class="login-divider"><span>or</span></div>
        <div v-if="env.googleClientId" ref="googleButtonRef" class="google-action"></div>
        <p class="switch-mode">
          {{ registering ? 'Already registered?' : 'New business owner?' }}
          <button type="button" :disabled="loading" @click="switchMode">
            {{ registering ? 'Sign in' : 'Create an account' }}
          </button>
        </p>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isAxiosError } from 'axios'
import artworkUrl from './car-wash-backdrop.jpg?url'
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
const passwordVisible = ref(false)

function switchMode() {
  registering.value = !registering.value
  errorMessage.value = ''
  password.value = ''
  passwordVisible.value = false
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
.game-login {
  --ink: #f3fbff;
  --cyan: #8deaff;
  --gold: #ffdb58;
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
  min-height: 100dvh;
  width: 100%;
  background: #071b39;
  color: var(--ink);
  font:
    500 16px/1.45 system-ui,
    sans-serif;
}
.login-art {
  position: relative;
  min-height: 100%;
  isolation: isolate;
}
.login-artwork {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 52% center;
}
.login-art::after {
  position: absolute;
  inset: 0;
  content: '';
  background: linear-gradient(90deg, transparent 83%, #091f40b8);
}
.login-content {
  display: grid;
  place-items: center;
  padding: clamp(22px, 5vw, 76px) clamp(16px, 3.5vw, 58px);
  background: radial-gradient(ellipse at 46% 13%, #166ba4 0%, #0d3a66 37%, #081d3b 82%);
}
.login-card {
  width: min(100%, 490px);
  padding: clamp(20px, 3vw, 42px);
  border: 1px solid #57cdec;
  border-top: 3px solid #a9f4ff;
  border-radius: 26px 26px 20px 20px;
  background: linear-gradient(145deg, #092e57f2, #071f42 76%);
  box-shadow:
    0 0 25px #47dfff42,
    0 22px 52px #000b;
}
.login-card h1 {
  margin: 0;
  font-size: clamp(32px, 4vw, 52px);
  font-weight: 950;
  font-style: italic;
  letter-spacing: -0.06em;
  line-height: 1.05;
}
.login-description {
  margin: 8px 0 24px;
  color: var(--cyan);
}
.login-field {
  display: grid;
  gap: 5px;
  margin-bottom: 14px;
  color: #e1f0ff;
  font-size: 14px;
  font-weight: 740;
}
.login-field input {
  width: 100%;
  min-width: 0;
  min-height: 46px;
  border: 1px solid #5098bc;
  border-radius: 10px;
  padding: 9px 12px;
  color: var(--ink);
  background: #0b355f;
  font: inherit;
}
.input-shell {
  position: relative;
  display: block;
}
.input-shell > i {
  position: absolute;
  top: 50%;
  left: 13px;
  transform: translateY(-50%);
  color: var(--cyan);
  pointer-events: none;
}
.input-shell input {
  padding-left: 44px;
}
.password-field input {
  padding-right: 49px;
}
.password-toggle {
  position: absolute;
  inset: 4px 4px 4px auto;
  width: 40px;
  color: var(--cyan);
  border-radius: 7px;
  background: #144975;
  cursor: pointer;
}
.login-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 11px;
  width: 100%;
  min-height: 52px;
  margin-top: 20px;
  border: 1px solid #ffebaa;
  border-radius: 11px;
  background: linear-gradient(#ffe16d, #ffbb2b);
  box-shadow:
    0 4px 0 #bc680c,
    0 9px 15px #0005;
  color: #172541;
  font-size: 17px;
  font-weight: 900;
  cursor: pointer;
}
.login-submit:not(:disabled):hover {
  background: #ffe484;
}
.login-submit:disabled {
  opacity: 0.7;
  cursor: wait;
}
.login-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0 10px;
  color: #c2dced;
  font-size: 13px;
}
.login-divider::before,
.login-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #5db9d855;
}
.google-action {
  display: grid;
  justify-content: center;
  min-width: 0;
}
.switch-mode {
  margin: 17px 0 0;
  text-align: center;
  font-size: 14px;
  color: #d3e9f9;
}
.switch-mode button {
  color: var(--gold);
  font-weight: 800;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.login-message {
  margin: 6px 0;
  color: #ffbcb8;
  font-size: 14px;
}
.game-login :is(button, input):focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 3px;
}
@media (max-width: 720px) {
  .game-login {
    grid-template-columns: 1fr;
    grid-template-rows: clamp(205px, 37vh, 330px) 1fr;
  }
  .login-artwork {
    object-position: center 13%;
  }
  .login-art::after {
    background: linear-gradient(180deg, transparent 70%, #0b325e);
  }
  .login-content {
    padding-top: 8px;
    align-items: start;
  }
}
@media (max-width: 370px) {
  .login-content {
    padding-inline: 10px;
  }
  .login-card {
    padding-inline: 14px;
  }
}
</style>
