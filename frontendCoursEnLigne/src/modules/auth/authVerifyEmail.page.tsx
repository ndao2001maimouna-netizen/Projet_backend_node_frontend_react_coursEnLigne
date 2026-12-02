import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authVerifyEmail } from './auth.api'
import './authVerifyEmail.page.css'

type VerificationState = 'loading' | 'success' | 'error'

export default function AuthVerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')
  const [state, setState] = useState<VerificationState>(() => (token ? 'loading' : 'error'))
  const [message, setMessage] = useState(() => (token ? '' : 'Le lien de vérification est manquant.'))

  useEffect(() => {
    if (!token) return

    let active = true
    void authVerifyEmail(token)
      .then((result) => {
        if (active) {
          setMessage(result)
          setState('success')
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(
            error instanceof Error ? error.message : 'Le lien de vérification est invalide ou expiré.',
          )
          setState('error')
        }
      })

    return () => {
      active = false
    }
  }, [token])

  const destination = localStorage.getItem('token') ? '/student' : '/auth/login'

  useEffect(() => {
    if (state !== 'success') return

    const timeout = window.setTimeout(() => {
      navigate(destination, { replace: true })
    }, 1200)

    return () => window.clearTimeout(timeout)
  }, [destination, navigate, state])

  return (
    <main className="email-verify">
      <Link className="email-verify__brand" to="/courses">
        <span aria-hidden="true">A</span>
        Academy
      </Link>
      <section className="email-verify__card" aria-labelledby="email-verify-title">
        <div
          className={`email-verify__icon email-verify__icon--${state}`}
          aria-hidden="true"
        >
          {state === 'success' ? '✓' : state === 'error' ? '!' : '…'}
        </div>
        <span className="email-verify__eyebrow">VÉRIFICATION DU COMPTE</span>
        <h1 id="email-verify-title">
          {state === 'success'
            ? 'Adresse vérifiée'
            : state === 'error'
              ? 'Vérification impossible'
              : 'Vérification en cours'}
        </h1>
        <p className={state === 'error' ? 'email-verify__message email-verify__message--error' : 'email-verify__message'} role={state === 'error' ? 'alert' : 'status'}>
          {state === 'loading' ? 'Nous confirmons votre adresse e-mail…' : message}
        </p>
        {state !== 'loading' && (
          <Link className="email-verify__action" to={destination}>
            {state === 'success' ? 'Accéder à mon espace' : 'Retourner à la connexion'}
          </Link>
        )}
      </section>
    </main>
  )
}
