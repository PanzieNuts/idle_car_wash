import { shallowRef } from 'vue'
import { http } from '@/shared/configuration/http'
import type { AuthResponse, AuthUser, GoogleLoginPayload } from './auth.type'

export const authenticatedUser = shallowRef<AuthUser | null>(null)

export const authService = {
  login(payload: { email: string; password: string }) {
    return http.post<AuthResponse>('/login', payload)
  },
  register(payload: { name: string; email: string; password: string }) {
    return http.post<AuthResponse>('/register', payload)
  },
  currentUser() {
    return http.get<AuthUser>('/user')
  },
  logout() {
    return http.post('/logout')
  },
  loginWithGoogle(payload: GoogleLoginPayload) {
    return http.post<AuthResponse>('/auth/google', payload)
  },
}
