export interface AuthUser {
  id: number
  name: string
  email: string
  google_id: string | null
  avatar: string | null
}

export interface GoogleLoginPayload {
  id_token: string
  device_name?: string
}

export interface AuthResponse {
  token: string
  user: AuthUser
}
