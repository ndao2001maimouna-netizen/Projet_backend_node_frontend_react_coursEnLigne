import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import AuthBanier from './auth.banier.tsx'
import { useAuthLogin } from './auth.hooks'
import './authLogin.page.css'

type LoginField = 'email' | 'password'

function setLoginValidationMessage(input: HTMLInputElement, field: LoginField) {
  if (!input.value) {
    input.setCustomValidity(
      field === 'email'
        ? 'Veuillez saisir votre adresse e-mail.'
        : 'Veuillez saisir votre mot de passe.',
    )
  } else if (field === 'email' && input.validity.typeMismatch) {
    input.setCustomValidity('Veuillez saisir une adresse e-mail valide.')
  } else {
    input.setCustomValidity('')
  }
}

function isLoginField(value: string): value is LoginField {
  return value === 'email' || value === 'password'
}

function clearLoginValidationMessage(event: FormEvent<HTMLInputElement>) {
  event.currentTarget.setCustomValidity('')
}

export default function AuthLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const logoutError =
    typeof location.state === 'object' &&
    location.state !== null &&
    'logoutError' in location.state &&
    typeof location.state.logoutError === 'string'
      ? location.state.logoutError
      : ''
  const {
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
  } = useAuthLogin()

  useEffect(() => {
    if (!user) return

    const destination =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'teacher'
          ? '/courses/manage'
          : '/student'
    navigate(destination, { replace: true })
  }, [navigate, user])

  return (
    <main className="auth-login">
      <AuthBanier />

      <section className="auth-login__panel" aria-labelledby="auth-login-title">
        <div className="auth-login__form-wrap">
          <span className="auth-login__form-eyebrow">BON RETOUR</span>
          <h2 id="auth-login-title">Connectez-vous</h2>
          <p className="auth-login__intro">
            Entrez vos identifiants pour accéder à votre espace.
          </p>

          <form
            className="auth-login__form"
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget

              for (const input of Array.from(form.querySelectorAll<HTMLInputElement>('input'))) {
                if (isLoginField(input.name)) {
                  setLoginValidationMessage(input, input.name)
                }
              }

              if (form.reportValidity()) {
                void submitLogin(event)
              }
            }}
          >
            <div className="auth-login__field">
              <label htmlFor="login-email">Adresse email</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="vous@exemple.com"
                maxLength={190}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                onInvalid={(event) => setLoginValidationMessage(event.currentTarget, 'email')}
                onInput={clearLoginValidationMessage}
              />
            </div>

            <div className="auth-login__field">
              <label htmlFor="login-password">Mot de passe</label>
              <div className="auth-login__password">
                <input
                  id="login-password"
                  name="password"
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Votre mot de passe"
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  onInvalid={(event) => setLoginValidationMessage(event.currentTarget, 'password')}
                  onInput={clearLoginValidationMessage}
                />
                <button
                  className="auth-login__visibility"
                  type="button"
                  onClick={() => setPasswordVisible((visible) => !visible)}
                  aria-label={passwordVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-pressed={passwordVisible}
                >
                
                </button>
              </div>
            </div>

            <button className="auth-login__submit" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="auth-login__spinner" aria-hidden="true" />
                  Connexion en cours…
                </>
              ) : (
                'Se connecter'
              )}
            </button>
          </form>

          {error && (
            <p className="auth-login__feedback auth-login__feedback--error" role="alert">
              {error}
            </p>
          )}
          {logoutError && (
            <p className="auth-login__feedback auth-login__feedback--error" role="alert">
              {logoutError}
            </p>
          )}
          {user && (
            <p className="auth-login__feedback auth-login__feedback--success" role="status">
              Connexion réussie. Bonjour, {user.name}.
            </p>
          )}
          <p className="auth-login__security">
            <span aria-hidden="true">●</span>
            Connexion sécurisée à votre compte
          </p>
          <p className="auth-login__switch">
            Pas encore de compte ? <Link to="/auth/register">Créer un compte</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
