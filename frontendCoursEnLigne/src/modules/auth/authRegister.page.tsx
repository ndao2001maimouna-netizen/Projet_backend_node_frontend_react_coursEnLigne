import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AuthBanier from './auth.banier.tsx'
import { useAuthRegister } from './auth.hooks'
import './authLogin.page.css'

type RegisterField = 'name' | 'email' | 'password' | 'password_confirmation'

function setRegisterValidationMessage(input: HTMLInputElement, field: RegisterField) {
  if (!input.value) {
    const messages: Record<RegisterField, string> = {
      name: 'Votre nom est obligatoire.',
      email: 'Votre adresse e-mail est obligatoire.',
      password: 'Veuillez saisir un mot de passe.',
      password_confirmation: 'Veuillez confirmer votre mot de passe.',
    }
    input.setCustomValidity(messages[field])
  } else if (field === 'email' && input.validity.typeMismatch) {
    input.setCustomValidity('Veuillez saisir une adresse e-mail valide.')
  } else if (input.validity.tooShort && field === 'name') {
    input.setCustomValidity('Le nom complet doit contenir au moins 2 caractères.')
  } else if (input.validity.tooShort) {
    input.setCustomValidity('Le mot de passe doit contenir au moins 8 caractères.')
  } else {
    input.setCustomValidity('')
  }
}

function isRegisterField(value: string): value is RegisterField {
  return ['name', 'email', 'password', 'password_confirmation'].includes(value)
}

function clearRegisterValidationMessage(event: FormEvent<HTMLInputElement>) {
  event.currentTarget.setCustomValidity('')
}

export default function AuthRegisterPage() {
  const {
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
  } = useAuthRegister()

  return (
    <main className="auth-login">
      <AuthBanier />

      <section className="auth-login__panel" aria-labelledby="auth-register-title">
        <div className="auth-login__form-wrap">
          <span className="auth-login__form-eyebrow">REJOIGNEZ ACADEMY</span>
          <h2 id="auth-register-title">Créer un compte</h2>
          <p className="auth-login__intro">
            Inscrivez-vous pour commencer votre parcours d’apprentissage.
          </p>

          <form
            className="auth-login__form"
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget

              for (const input of Array.from(form.querySelectorAll<HTMLInputElement>('input'))) {
                if (isRegisterField(input.name)) {
                  setRegisterValidationMessage(input, input.name)
                }
              }

              if (form.reportValidity()) {
                void submitRegister(event)
              }
            }}
          >
            <div className="auth-login__field">
              <label htmlFor="register-name">Nom complet</label>
              <input
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Votre nom"
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                onInvalid={(event) => setRegisterValidationMessage(event.currentTarget, 'name')}
                onInput={clearRegisterValidationMessage}
              />
            </div>

            <div className="auth-login__field">
              <label htmlFor="register-email">Adresse email</label>
              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="vous@exemple.com"
                maxLength={190}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                onInvalid={(event) => setRegisterValidationMessage(event.currentTarget, 'email')}
                onInput={clearRegisterValidationMessage}
              />
            </div>

            <div className="auth-login__field">
              <label htmlFor="register-password">Mot de passe</label>
              <input
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Au moins 8 caractères"
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onInvalid={(event) => setRegisterValidationMessage(event.currentTarget, 'password')}
                onInput={clearRegisterValidationMessage}
              />
            </div>

            <div className="auth-login__field">
              <label htmlFor="register-password-confirmation">Confirmer le mot de passe</label>
              <input
                id="register-password-confirmation"
                name="password_confirmation"
                type="password"
                autoComplete="new-password"
                placeholder="Répétez votre mot de passe"
                minLength={8}
                maxLength={128}
                value={passwordConfirmation}
                onChange={(event) => setPasswordConfirmation(event.target.value)}
                onInvalid={(event) =>
                  setRegisterValidationMessage(event.currentTarget, 'password_confirmation')
                }
                onInput={clearRegisterValidationMessage}
              />
            </div>

            <button className="auth-login__submit" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="auth-login__spinner" aria-hidden="true" />
                  Création du compte…
                </>
              ) : (
                'Créer mon compte'
              )}
            </button>
          </form>

          {error && (
            <p className="auth-login__feedback auth-login__feedback--error" role="alert">
              {error}
            </p>
          )}
          <p className="auth-login__switch">
            Déjà un compte ? <Link to="/auth/login">Se connecter</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
