import type { Router } from 'vue-router'
import { isAxiosError } from 'axios'
import { TOKEN_KEY } from '@/shared/constant'
import { authService } from '@/modules/auth/auth.service'

export function setupGuards(router: Router) {
  router.beforeEach(async (to) => {
    if (to.meta.title) document.title = to.meta.title
    if (!to.meta.requiredAuth) return true
    if (!sessionStorage.getItem(TOKEN_KEY)) return { name: 'login' }

    try {
      await authService.currentUser()
      return true
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        sessionStorage.removeItem(TOKEN_KEY)
        return { name: 'login' }
      }
      return { name: 'login', query: { unavailable: '1' } }
    }
  })
}
