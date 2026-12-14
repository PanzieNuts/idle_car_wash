import { http } from '@/shared/configuration/http'
import type { AuthResponse, GoogleLoginPayload } from './auth.type'

export const authService = {
  loginWithGoogle(payload: GoogleLoginPayload) {
    return http.post<AuthResponse>('/auth/google', payload)
  },
}
