import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoConference,
} from '@livekit/components-react'
import { MediaDeviceFailure } from 'livekit-client'
import '@livekit/components-styles'
import { useCurrentUser } from '../auth/auth.hooks'
import LogoutButton from '../auth/LogoutButton'
import CourseLiveReactions from './courseLive.reactions'
import {
  decideCourseLiveAccessRequest,
  getCourseLiveAccessRequestStatus,
  getCourseLiveAccessRequests,
  getCourseLiveStatus,
  joinApprovedCourseLive,
  joinCourseLive,
  joinCourseLiveByInvite,
  requestCourseLiveAccess,
  resolveCourseLiveInvite,
  rotateCourseLiveInvite,
  startCourseLive,
  stopCourseLive,
  type CourseLiveAccessMode,
  type CourseLiveAccessRequestCredentials,
  type CourseLiveAccessRequestStatus,
  type CourseLiveAccessRequestSummary,
  type CourseLiveCredentials,
  type CourseLiveStatus,
} from './course-live.api'
import './courseLive.page.css'

function getLiveErrorMessage(cause: unknown, fallback: string) {
  if (!(cause instanceof Error)) return fallback

  if (cause.message.includes('L’identifiant demandé est invalide.')) {
    return 'Ce lien ne correspond pas à un cours valide. Utilisez « Retour au cours », puis ouvrez le live depuis le cours publié.'
  }

  return cause.message
}

function getCameraErrorMessage(failure?: MediaDeviceFailure) {
  switch (failure) {
    case MediaDeviceFailure.PermissionDenied:
      return 'L’accès à la caméra est refusé. Autorisez la caméra dans les paramètres du navigateur, puis réessayez.'
    case MediaDeviceFailure.NotFound:
      return 'Le navigateur ne détecte aucune caméra. Vérifiez qu’elle est branchée et autorisée dans les paramètres de confidentialité de votre appareil, fermez les autres applications qui pourraient l’utiliser, puis rechargez la page.'
    case MediaDeviceFailure.DeviceInUse:
      return 'La caméra est déjà utilisée par une autre application. Fermez-la puis réessayez.'
    default:
      return 'Impossible d’activer la caméra. Vérifiez ses permissions et ouvrez cette page en HTTPS ou sur localhost.'
  }
}

function getAccessModeLabel(accessMode: CourseLiveAccessMode) {
  switch (accessMode) {
    case 'public':
      return 'Lien public'
    case 'approval':
      return 'Demande d’accès à valider'
    case 'enrolled':
      return 'Étudiants inscrits uniquement'
  }
}

export default function CourseLivePage() {
  const { id: courseId } = useParams()
  const location = useLocation()
  const inviteCode = new URLSearchParams(location.hash.slice(1)).get('invite') ?? ''
  const { user, loading: authLoading } = useCurrentUser()
  const [status, setStatus] = useState<CourseLiveStatus | null>(null)
  const [credentials, setCredentials] = useState<CourseLiveCredentials | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selectedAccessMode, setSelectedAccessMode] =
    useState<CourseLiveAccessMode>('enrolled')
  const [hostInviteCode, setHostInviteCode] = useState('')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [guestName, setGuestName] = useState('')
  const [accessRequest, setAccessRequest] =
    useState<CourseLiveAccessRequestCredentials | null>(null)
  const [accessRequestStatus, setAccessRequestStatus] =
    useState<CourseLiveAccessRequestStatus | null>(null)
  const [pendingRequests, setPendingRequests] = useState<CourseLiveAccessRequestSummary[]>([])

  const isHost = user?.role === 'teacher' || user?.role === 'admin'
  const backPath = inviteCode ? '/courses' : isHost ? '/courses/manage' : `/student/courses/${courseId ?? ''}`
  const displayedError =
    !authLoading && !courseId
      ? 'Le lien du live ne contient pas l’identifiant du cours. Utilisez « Retour au cours » pour revenir à la liste.'
      : error
  const inviteLink =
    hostInviteCode && courseId
      ? `${window.location.origin}/courses/${courseId}/live#invite=${encodeURIComponent(hostInviteCode)}`
      : ''

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true)
    setError('')
    try {
      if (!courseId) throw new Error('Le cours demandé est introuvable.')
      const liveStatus = inviteCode
        ? await resolveCourseLiveInvite(courseId, inviteCode)
        : await getCourseLiveStatus(courseId)
      setStatus(liveStatus)
    } catch (cause: unknown) {
      setError(getLiveErrorMessage(cause, 'Impossible de vérifier le live.'))
    } finally {
      setLoadingStatus(false)
    }
  }, [courseId, inviteCode])

  useEffect(() => {
    if (authLoading || !courseId) return

    let active = true
    const loadStatus = inviteCode
      ? resolveCourseLiveInvite(courseId, inviteCode)
      : getCourseLiveStatus(courseId)
    void loadStatus
      .then((result) => {
        if (active) {
          setStatus(result)
          setError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(getLiveErrorMessage(cause, 'Impossible de vérifier le live.'))
        }
      })
      .finally(() => {
        if (active) setLoadingStatus(false)
      })

    return () => {
      active = false
    }
  }, [authLoading, courseId, inviteCode])

  useEffect(() => {
    if (authLoading || credentials || !courseId || inviteCode) return

    let active = true
    const timer = window.setInterval(() => {
      void getCourseLiveStatus(courseId)
        .then((result) => {
          if (active) {
            setStatus(result)
            setError('')
          }
        })
        .catch((cause: unknown) => {
          if (active) {
            setError(getLiveErrorMessage(cause, 'Impossible de vérifier le live.'))
          }
        })
    }, 15_000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [authLoading, courseId, credentials, inviteCode])

  useEffect(() => {
    if (
      authLoading ||
      !isHost ||
      !courseId ||
      inviteCode ||
      !status?.active ||
      status.accessMode !== 'approval'
    ) {
      return
    }

    let active = true
    const refreshRequests = () => {
      void getCourseLiveAccessRequests(courseId)
        .then((requests) => {
          if (active) setPendingRequests(requests)
        })
        .catch((cause: unknown) => {
          if (active) {
            setError(getLiveErrorMessage(cause, 'Impossible de charger les demandes d’accès.'))
          }
        })
    }
    refreshRequests()
    const timer = window.setInterval(refreshRequests, 5_000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [authLoading, courseId, inviteCode, isHost, status?.accessMode, status?.active])

  useEffect(() => {
    if (!courseId || !accessRequest || accessRequestStatus !== 'pending') return

    let active = true
    const refreshRequest = () => {
      void getCourseLiveAccessRequestStatus(courseId, accessRequest)
        .then((requestStatus) => {
          if (active) setAccessRequestStatus(requestStatus)
        })
        .catch((cause: unknown) => {
          if (active) {
            setError(getLiveErrorMessage(cause, 'Impossible de vérifier la demande d’accès.'))
          }
        })
    }
    refreshRequest()
    const timer = window.setInterval(refreshRequest, 12_000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [accessRequest, accessRequestStatus, courseId])

  async function connectToLive() {
    if (!courseId) return

    setBusy(true)
    setError('')
    try {
      const liveCredentials =
        isHost && !status?.active
          ? await startCourseLive(courseId, selectedAccessMode)
          : await joinCourseLive(courseId)
      setCredentials(liveCredentials)
      if (liveCredentials.inviteCode) {
        setHostInviteCode(liveCredentials.inviteCode)
        setInviteCopied(false)
      }
      setStatus({
        active: true,
        courseTitle: liveCredentials.courseTitle,
        accessMode: liveCredentials.accessMode ?? status?.accessMode ?? 'enrolled',
      })
    } catch (cause: unknown) {
      setError(getLiveErrorMessage(cause, 'Impossible de rejoindre le live.'))
    } finally {
      setBusy(false)
    }
  }

  async function joinUsingInvite() {
    if (!courseId || !inviteCode) return
    const displayName = guestName.trim()
    if (displayName.length < 2) {
      setError('Saisissez votre nom pour continuer.')
      return
    }

    setBusy(true)
    setError('')
    try {
      if (status?.accessMode === 'public') {
        const liveCredentials = await joinCourseLiveByInvite(courseId, inviteCode, displayName)
        setCredentials(liveCredentials)
        setStatus((current) => current ? { ...current, active: true } : current)
      } else if (status?.accessMode === 'approval') {
        const request = await requestCourseLiveAccess(courseId, inviteCode, displayName)
        setAccessRequest(request)
        setAccessRequestStatus('pending')
      }
    } catch (cause: unknown) {
      setError(getLiveErrorMessage(cause, 'Impossible de demander l’accès au live.'))
    } finally {
      setBusy(false)
    }
  }

  async function joinAfterApproval() {
    if (!courseId || !accessRequest) return

    setBusy(true)
    setError('')
    try {
      const liveCredentials = await joinApprovedCourseLive(courseId, accessRequest)
      setCredentials(liveCredentials)
      setStatus((current) => current ? { ...current, active: true } : current)
    } catch (cause: unknown) {
      setError(getLiveErrorMessage(cause, 'Impossible de rejoindre le live.'))
    } finally {
      setBusy(false)
    }
  }

  async function createOrCopyInviteLink() {
    if (!courseId) return

    setBusy(true)
    setError('')
    try {
      const code = hostInviteCode || await rotateCourseLiveInvite(courseId)
      setHostInviteCode(code)
      const link = `${window.location.origin}/courses/${courseId}/live#invite=${encodeURIComponent(code)}`
      await navigator.clipboard.writeText(link)
      setInviteCopied(true)
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? `Le lien n’a pas pu être copié automatiquement. Copiez-le dans le champ affiché. ${cause.message}`
          : 'Impossible de créer ou copier le lien d’accès.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function decideRequest(requestId: string, decision: 'approve' | 'reject') {
    if (!courseId) return

    setBusy(true)
    setError('')
    try {
      await decideCourseLiveAccessRequest(courseId, requestId, decision)
      setPendingRequests((current) => current.filter((request) => request.id !== requestId))
    } catch (cause: unknown) {
      setError(getLiveErrorMessage(cause, 'Impossible de traiter la demande d’accès.'))
    } finally {
      setBusy(false)
    }
  }

  async function endLive() {
    if (!courseId) return

    setBusy(true)
    setError('')
    try {
      await stopCourseLive(courseId)
      setCredentials(null)
      setHostInviteCode('')
      setInviteCopied(false)
      setPendingRequests([])
      setStatus((current) => (current ? { ...current, active: false } : current))
    } catch (cause: unknown) {
      setError(getLiveErrorMessage(cause, 'Impossible de terminer le live.'))
    } finally {
      setBusy(false)
    }
  }

  const approvalQueue = isHost && !inviteCode && status?.active && status.accessMode === 'approval'
  const shareInvite = isHost && !inviteCode && status?.active && status.accessMode !== 'enrolled'

  return (
    <main className="course-live">
      <header className="course-live__header">
        <Link className="course-live__brand" to={backPath}>
          <span aria-hidden="true">A</span>
          Academy
        </Link>
        <div className="course-live__header-actions">
          <Link className="course-live__back" to={backPath}>
            {inviteCode ? 'Retour aux cours' : 'Retour au cours'}
          </Link>
          {user && <LogoutButton />}
        </div>
      </header>

      <section className="course-live__content">
        <div className="course-live__heading">
          <span className="course-live__eyebrow">CLASSE EN DIRECT</span>
          <h1>{status?.courseTitle || 'Live du cours'}</h1>
          <p>
            {status?.active
              ? 'Dans la salle, cliquez sur l’icône caméra pour l’activer. Autorisez son accès dans le navigateur si demandé.'
              : 'Le professeur n’a pas encore démarré le live.'}
          </p>
        </div>

        {displayedError && <p className="course-live__error" role="alert">{displayedError}</p>}

        {shareInvite && (
          <section className="course-live__access-panel" aria-label="Lien d’accès au live">
            <h2>Lien d’accès au live</h2>
            <p>
              {status.accessMode === 'public'
                ? 'Toute personne possédant ce lien peut rejoindre le live sans compte.'
                : 'Toute personne possédant ce lien peut demander à entrer. Vous devrez accepter sa demande.'}
            </p>
            {inviteLink && (
              <input
                className="course-live__invite-link"
                aria-label="Lien à partager"
                readOnly
                value={inviteLink}
                onFocus={(event) => event.currentTarget.select()}
              />
            )}
            <button
              className="course-live__join"
              type="button"
              disabled={busy}
              onClick={() => void createOrCopyInviteLink()}
            >
              {busy ? 'Préparation…' : inviteCopied ? 'Lien copié' : hostInviteCode ? 'Copier le lien' : 'Créer le lien'}
            </button>
            {!hostInviteCode && (
              <p className="course-live__hint">
                La création d’un nouveau lien désactive le précédent.
              </p>
            )}
          </section>
        )}

        {approvalQueue && (
          <section className="course-live__access-panel" aria-label="Demandes en attente">
            <h2>Demandes d’accès ({pendingRequests.length})</h2>
            {pendingRequests.length === 0 ? (
              <p>Aucune demande en attente.</p>
            ) : (
              <ul className="course-live__request-list">
                {pendingRequests.map((request) => (
                  <li key={request.id}>
                    <span>{request.displayName}</span>
                    <div className="course-live__actions">
                      <button
                        className="course-live__join"
                        type="button"
                        disabled={busy}
                        onClick={() => void decideRequest(request.id, 'approve')}
                      >
                        Accepter
                      </button>
                      <button
                        className="course-live__refresh"
                        type="button"
                        disabled={busy}
                        onClick={() => void decideRequest(request.id, 'reject')}
                      >
                        Refuser
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {authLoading || (Boolean(courseId) && loadingStatus) ? (
          <p className="course-live__notice" role="status">Vérification du live…</p>
        ) : credentials ? (
          <section className="course-live__room" aria-label="Salle de visioconférence">
            <div className="course-live__room-toolbar">
              <span className="course-live__live-indicator"><span /> EN DIRECT</span>
              {isHost && (
                <button
                  className="course-live__end"
                  type="button"
                  disabled={busy}
                  onClick={() => void endLive()}
                >
                  {busy ? 'Fermeture…' : 'Terminer le live'}
                </button>
              )}
            </div>
            <LiveKitRoom
              data-lk-theme="default"
              serverUrl={credentials.serverUrl}
              token={credentials.token}
              connect
              audio={false}
              video={false}
              onError={(cause) => setError(cause.message)}
              onMediaDeviceFailure={(failure, kind) => {
                if (kind === 'videoinput') setError(getCameraErrorMessage(failure))
              }}
              onDisconnected={() => {
                setCredentials(null)
                void refreshStatus()
              }}
            >
              <div className="course-live__conference">
                <VideoConference />
              </div>
              <RoomAudioRenderer />
              <CourseLiveReactions
                isHost={isHost}
                hostIdentity={credentials.hostIdentity}
                onError={setError}
              />
            </LiveKitRoom>
          </section>
        ) : inviteCode ? (
          <section className="course-live__card">
            <span className={`course-live__status ${status?.active ? 'course-live__status--active' : ''}`}>
              <span aria-hidden="true" />
              {status?.active ? getAccessModeLabel(status.accessMode) : 'Live indisponible'}
            </span>
            {status?.active && !accessRequestStatus && (
              <div className="course-live__guest-form">
                <label htmlFor="guest-display-name">Votre nom</label>
                <input
                  id="guest-display-name"
                  autoComplete="name"
                  maxLength={80}
                  value={guestName}
                  onChange={(event) => setGuestName(event.target.value)}
                />
                <button
                  className="course-live__join"
                  type="button"
                  disabled={busy || guestName.trim().length < 2}
                  onClick={() => void joinUsingInvite()}
                >
                  {busy
                    ? 'Connexion…'
                    : status.accessMode === 'public'
                      ? 'Rejoindre le live'
                      : 'Demander à rejoindre'}
                </button>
              </div>
            )}
            {accessRequestStatus === 'pending' && (
              <p className="course-live__notice" role="status">
                Demande envoyée. Attendez l’acceptation du professeur…
              </p>
            )}
            {accessRequestStatus === 'approved' && (
              <button
                className="course-live__join"
                type="button"
                disabled={busy}
                onClick={() => void joinAfterApproval()}
              >
                {busy ? 'Connexion…' : 'Entrer dans le live'}
              </button>
            )}
            {(accessRequestStatus === 'rejected' || accessRequestStatus === 'expired') && (
              <div>
                <p>
                  {accessRequestStatus === 'rejected'
                    ? 'Votre demande a été refusée.'
                    : 'Votre demande a expiré.'}
                </p>
                <button
                  className="course-live__refresh"
                  type="button"
                  onClick={() => {
                    setAccessRequest(null)
                    setAccessRequestStatus(null)
                  }}
                >
                  Faire une nouvelle demande
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="course-live__card">
            <span className={`course-live__status ${status?.active ? 'course-live__status--active' : ''}`}>
              <span aria-hidden="true" />
              {status?.active
                ? `Live en cours · ${getAccessModeLabel(status.accessMode)}`
                : 'En attente du professeur'}
            </span>
            {isHost && !status?.active && (
              <label className="course-live__mode-select">
                Mode d’accès pour ce live
                <select
                  value={selectedAccessMode}
                  onChange={(event) => setSelectedAccessMode(event.target.value as CourseLiveAccessMode)}
                >
                  <option value="public">Lien public — le lien suffit</option>
                  <option value="approval">Salle d’attente — le professeur accepte</option>
                  <option value="enrolled">Étudiants inscrits uniquement</option>
                </select>
              </label>
            )}
            <div className="course-live__actions">
              {isHost || (status?.active && status.accessMode === 'enrolled') ? (
                <button
                  className="course-live__join"
                  type="button"
                  disabled={busy || !courseId}
                  onClick={() => void connectToLive()}
                >
                  {busy
                    ? 'Connexion…'
                    : isHost && !status?.active
                      ? 'Démarrer le live'
                      : status?.active
                        ? 'Rejoindre le live'
                        : 'Démarrer le live'}
                </button>
              ) : status?.active && status.accessMode !== 'enrolled' ? (
                <p>Demandez au professeur le lien d’accès à ce live.</p>
              ) : (
                <p>Cette page se mettra à jour lorsque le professeur démarrera le live.</p>
              )}
              <button
                className="course-live__refresh"
                type="button"
                disabled={busy}
                onClick={() => void refreshStatus()}
              >
                Actualiser
              </button>
            </div>
          </section>
        )}
      </section>
    </main>
  )
}
