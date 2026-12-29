import type { Router } from 'vue-router'
import { isAxiosError } from 'axios'
import { TOKEN_KEY } from '@/shared/constant'
import { authenticatedUser, authService } from '@/modules/auth/auth.service'

export function setupGuards(router: Router) {
  router.beforeEach(async (to) => {
    if (to.meta.title) document.title = to.meta.title
    if (!to.meta.requiredAuth) return true
    if (!sessionStorage.getItem(TOKEN_KEY)) {
      authenticatedUser.value = null
      return { name: 'login' }
    }

    try {
      const { data } = await authService.currentUser()
      authenticatedUser.value = data
      return true
    } catch (error) {
      authenticatedUser.value = null
      if (isAxiosError(error) && error.response?.status === 401) {
        sessionStorage.removeItem(TOKEN_KEY)
        return { name: 'login' }
      }
      return { name: 'login', query: { unavailable: '1' } }
    }
  })
}
