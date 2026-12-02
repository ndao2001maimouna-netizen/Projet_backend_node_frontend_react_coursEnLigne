import { request } from '../../services/api'
import type {
  AuthLoginResponse,
  AuthMeResponse,
  AuthRegisterResponse,
  AuthUser,
} from './auth.types'

export interface AuthLoginCredentials {
  email: string
  password: string
}

export interface AuthRegisterCredentials {
  name: string
  email: string
  password: string
  password_confirmation: string
}

export interface AuthRegisterResult {
  user: AuthUser
  message: string
}

interface AuthMessageResponse {
  success: boolean
  data?: {
    message?: string
    debug?: { verification_token?: string }
  }
}

export async function authMe(): Promise<AuthUser> {
  const response = await request<AuthMeResponse>('/auth/me', {}, 'Impossible de vérifier votre session.')

  if (!response.success || !response.data) {
    throw new Error('La réponse du serveur ne contient pas votre profil.')
  }

  return response.data
}

export async function authLogout(): Promise<void> {
  const refreshToken = localStorage.getItem('refresh_token')

  try {
    if (!refreshToken) return

    const response = await request<AuthMessageResponse>(
      '/auth/logout',
      { method: 'POST', data: { refresh_token: refreshToken } },
      'Impossible de fermer votre session sur le serveur.',
    )

    if (!response.success) {
      throw new Error('Le serveur n’a pas confirmé la fermeture de votre session.')
    }
  } finally {
    localStorage.removeItem('token')
    localStorage.removeItem('refresh_token')
  }
}

export async function authResendVerification(): Promise<{
  message: string
  verificationToken?: string
}> {
  const response = await request<AuthMessageResponse>(
    '/auth/email/verification-notification',
    { method: 'POST' },
    'Impossible de renvoyer le lien de vérification.',
  )

  if (!response.success || !response.data?.message) {
    throw new Error('La réponse du serveur ne contient pas le résultat de l’envoi.')
  }

  return {
    message: response.data.message,
    ...(response.data.debug?.verification_token
      ? { verificationToken: response.data.debug.verification_token }
      : {}),
  }
}

export async function authVerifyEmail(token: string): Promise<string> {
  const response = await request<AuthMessageResponse>(
    '/auth/email/verify',
    { method: 'POST', data: { token } },
    'Le lien de vérification est invalide ou expiré.',
  )

  if (!response.success || !response.data?.message) {
    throw new Error('La réponse du serveur ne confirme pas la vérification.')
  }

  return response.data.message
}

export async function authLogin(credentials: AuthLoginCredentials): Promise<AuthUser> {
  const response = await request<AuthLoginResponse>(
    '/auth/login',
    {
      method: 'POST',
      data: credentials,
    },
    'Email ou mot de passe incorrect.',
  )

  const user = response.data?.user
  const accessToken = response.data?.access_token
  const refreshToken = response.data?.refresh_token

  if (!response.success || !user || !accessToken || !refreshToken) {
    throw new Error('La réponse de connexion du serveur est incomplète.')
  }

  localStorage.setItem('token', accessToken)
  localStorage.setItem('refresh_token', refreshToken)

  return user
}

export async function authRegister(
  credentials: AuthRegisterCredentials,
): Promise<AuthRegisterResult> {
  const response = await request<AuthRegisterResponse>(
    '/auth/register',
    {
      method: 'POST',
      data: credentials,
    },
    'La création du compte a échoué.',
  )

  const user = response.data?.user
  const accessToken = response.data?.access_token
  const refreshToken = response.data?.refresh_token
  const verificationToken = response.data?.debug?.verification_token

  if (!response.success || !user || !accessToken || !refreshToken) {
    throw new Error('La réponse d’inscription du serveur est incomplète.')
  }

  localStorage.setItem('token', accessToken)
  localStorage.setItem('refresh_token', refreshToken)

  if (verificationToken) {
    await authVerifyEmail(verificationToken)
  }

  return {
    user,
    message: response.data?.message ?? 'Votre compte a été créé.',
  }
}
