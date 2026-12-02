import { useState, type FormEvent } from 'react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { authLogin, authMe, authRegister } from './auth.api'
import type { AuthUser } from './auth.types'

export function useCurrentUser() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')))
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    if (!localStorage.getItem('token')) return

    void authMe()
      .then((authenticatedUser) => {
        if (active) setUser(authenticatedUser)
      })
      .catch((caughtError: unknown) => {
        if (active) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : 'Impossible de vérifier votre compte.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return { user, loading, error }
}

export function useAuthLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [user, setUser] = useState<AuthUser | null>(null)

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setUser(null)
    setLoading(true)

    try {
      const authenticatedUser = await authLogin({ email, password })
      setUser(authenticatedUser)
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'La connexion a échoué. Veuillez réessayer.',
      )
    } finally {
      setLoading(false)
    }
  }

  return {
    email,
    setEmail,
    password,
    setPassword,
    passwordVisible,
    setPasswordVisible,
    loading,
    error,
    user,
    submitLogin,
  }
}

export function useAuthRegister() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submitRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await authRegister({
        name,
        email,
        password,
        password_confirmation: passwordConfirmation,
      })
      navigate('/student', { replace: true })
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'La création du compte a échoué. Veuillez réessayer.',
      )
    } finally {
      setLoading(false)
    }
  }

  return {
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    passwordConfirmation,
    setPasswordConfirmation,
    loading,
    error,
    submitRegister,
  }
}
