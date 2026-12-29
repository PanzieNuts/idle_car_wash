export const PLAYER_ROLE = 1
export const ADMIN_ROLE = 2

export interface AuthUser {
  id: number
  name: string
  email: string
  google_id: string | null
  avatar: string | null
  role: typeof PLAYER_ROLE | typeof ADMIN_ROLE
}

export interface GoogleLoginPayload {
  id_token: string
  device_name?: string
}

export interface AuthResponse {
  token: string
  user: AuthUser
}
