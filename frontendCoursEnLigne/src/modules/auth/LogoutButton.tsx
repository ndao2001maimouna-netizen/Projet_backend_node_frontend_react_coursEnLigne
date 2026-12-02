import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authLogout } from './auth.api'
import './LogoutButton.css'

export default function LogoutButton() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  async function handleLogout() {
    if (loading) return

    setLoading(true)
    try {
      await authLogout()
      navigate('/auth/login', { replace: true })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Une erreur inconnue est survenue.'
      navigate('/auth/login', {
        replace: true,
        state: {
          logoutError: `Votre session a été fermée sur cet appareil, mais le serveur n’a pas pu la révoquer : ${message}`,
        },
      })
    }
  }

  return (
    <button
      className="auth-logout-button"
      type="button"
      onClick={() => void handleLogout()}
      disabled={loading}
    >
      {loading ? 'Déconnexion…' : 'Se déconnecter'}
    </button>
  )
}
