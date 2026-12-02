export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'admin' | 'teacher' | 'learner'
  is_active: boolean
  email_verified: boolean
  email_verified_at: string | null
  last_login_at: string | null
  created_at: string
  updated_at: string
}

export interface AuthLoginResponse {
  success: boolean
  data?: {
    user?: AuthUser
    access_token?: string
    refresh_token?: string
    token_type?: 'Bearer'
    expires_in?: number
    session_id?: string
  }
}

export interface AuthRegisterResponse {
  success: boolean
  data?: {
    user?: AuthUser
    access_token?: string
    refresh_token?: string
    verification_required?: boolean
    message?: string
    debug?: {
      verification_token?: string
    }
  }
}

export interface AuthMeResponse {
  success: boolean
  data?: AuthUser
}
