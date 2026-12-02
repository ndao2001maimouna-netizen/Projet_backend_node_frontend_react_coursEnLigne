import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { authResendVerification, authVerifyEmail } from '../auth/auth.api'
import { useCurrentUser } from '../auth/auth.hooks'
import LogoutButton from '../auth/LogoutButton'
import {
  cancelEnrollment,
  enrollInCourse,
  getPublicCourses,
  getStudentEnrollments,
  type CourseCategory,
  type PublicCourse,
  type StudentEnrollment,
} from './courses.api'
import './student.page.css'

const enrollmentsPageSize = 6
const catalogPageSize = 3
type CourseCategoryFilter = CourseCategory | 'all'
type EnrollmentStatusFilter = StudentEnrollment['status'] | 'all'

async function loadStudentDashboard() {
  const [courses, enrollments] = await Promise.all([
    getPublicCourses(),
    getStudentEnrollments(),
  ])
  return { courses, enrollments }
}

export default function StudentPage() {
  const { user, loading: authLoading, error: authError } = useCurrentUser()
  const [courses, setCourses] = useState<PublicCourse[]>([])
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [categoryInput, setCategoryInput] = useState<CourseCategoryFilter>('all')
  const [category, setCategory] = useState<CourseCategoryFilter>('all')
  const [levelInput, setLevelInput] = useState('')
  const [level, setLevel] = useState('')
  const [catalogPage, setCatalogPage] = useState(1)
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([])
  const [enrollmentStatusInput, setEnrollmentStatusInput] =
    useState<EnrollmentStatusFilter>('all')
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatusFilter>('all')
  const [enrollmentPage, setEnrollmentPage] = useState(1)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [busyCourseId, setBusyCourseId] = useState('')
  const [verificationLoading, setVerificationLoading] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState('')
  const [verificationError, setVerificationError] = useState('')

  const isLearner = user?.role === 'learner'
  const canAccessDashboard = isLearner && user.email_verified

  useEffect(() => {
    if (!canAccessDashboard) return

    let active = true
    void loadStudentDashboard()
      .then((result) => {
        if (active) {
          setCourses(result.courses)
          setEnrollments(result.enrollments)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : 'Impossible de charger votre espace étudiant.',
          )
        }
      })
      .finally(() => {
        if (active) setHasLoaded(true)
      })

    return () => {
      active = false
    }
  }, [canAccessDashboard])

  async function refreshDashboard() {
    const result = await loadStudentDashboard()
    setCourses(result.courses)
    setEnrollments(result.enrollments)
  }

  async function resendVerification() {
    setVerificationLoading(true)
    setVerificationMessage('')
    setVerificationError('')

    try {
      const result = await authResendVerification()
      if (result.verificationToken) {
        await authVerifyEmail(result.verificationToken)
        window.location.reload()
        return
      }

      setVerificationMessage(result.message)
    } catch (error) {
      setVerificationError(
        error instanceof Error ? error.message : 'Impossible de renvoyer le lien.',
      )
    } finally {
      setVerificationLoading(false)
    }
  }

  async function handleEnroll(course: PublicCourse) {
    setBusyCourseId(course.id)
    setActionError('')
    setMessage('')

    try {
      const enrollment = await enrollInCourse(course.id)
      setEnrollments((current) => [
        ...current,
        { ...enrollment, course: { ...course, status: 'publier' } },
      ])
      setMessage(`Votre demande d’accès au cours « ${course.title} » a été envoyée au professeur.`)
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'La demande d’accès au cours a échoué.'
      setActionError(errorMessage)
      if (
        errorMessage.toLowerCase().includes('déjà inscrit') ||
        errorMessage.toLowerCase().includes('existe déjà pour ce cours')
      ) {
        try {
          await refreshDashboard()
        } catch (refreshError) {
          setActionError(
            refreshError instanceof Error
              ? refreshError.message
              : 'Impossible d’actualiser vos inscriptions.',
          )
        }
      }
    } finally {
      setBusyCourseId('')
    }
  }

  async function handleCancel(enrollment: StudentEnrollment) {
    const isPending = enrollment.status === 'pending'
    const action = isPending ? 'demande' : 'inscription'
    if (!window.confirm(`Annuler votre ${action} à « ${enrollment.course?.title ?? 'ce cours'} » ?`)) {
      return
    }

    setBusyCourseId(enrollment.courseId)
    setActionError('')
    setMessage('')

    try {
      await cancelEnrollment(enrollment.id)
      await refreshDashboard()
      setMessage(isPending ? 'Votre demande d’accès a été annulée.' : 'Votre inscription a été annulée.')
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'L’annulation de l’inscription a échoué.',
      )
    } finally {
      setBusyCourseId('')
    }
  }

  async function checkEnrollmentStatus(enrollment: StudentEnrollment) {
    setBusyCourseId(enrollment.courseId)
    setActionError('')
    setMessage('')

    try {
      const latestEnrollments = await getStudentEnrollments()
      setEnrollments(latestEnrollments)
      const latest = latestEnrollments.find((item) => item.id === enrollment.id)

      if (latest?.status === 'active' || latest?.status === 'completed') {
        setMessage(
          `Le professeur a accepté votre demande pour « ${enrollment.course?.title ?? 'ce cours'} ». Vous pouvez maintenant y accéder.`,
        )
      } else if (latest?.status === 'cancelled') {
        setMessage('Votre demande a été refusée ou annulée.')
      } else if (latest?.status === 'pending') {
        setMessage('Votre demande est toujours en attente de la réponse du professeur.')
      } else {
        setMessage('Cette demande n’est plus disponible. Actualisez votre espace étudiant.')
      }
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Impossible de vérifier la réponse du professeur.',
      )
    } finally {
      setBusyCourseId('')
    }
  }

  function applyCourseFilters() {
    setSearch(searchInput.trim())
    setCategory(categoryInput)
    setLevel(levelInput.trim())
    setEnrollmentStatus(enrollmentStatusInput)
    setEnrollmentPage(1)
    setCatalogPage(1)
  }

  function submitCourseFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    applyCourseFilters()
  }

  function resetCourseFilters() {
    setSearchInput('')
    setSearch('')
    setEnrollmentStatusInput('all')
    setEnrollmentStatus('all')
    setCategoryInput('all')
    setCategory('all')
    setLevelInput('')
    setLevel('')
    setEnrollmentPage(1)
    setCatalogPage(1)
  }

  const activeCount = enrollments.filter((enrollment) => enrollment.status === 'active').length
  const pendingCount = enrollments.filter((enrollment) => enrollment.status === 'pending').length
  const completedCount = enrollments.filter((enrollment) => enrollment.status === 'completed').length
  const availableCount = courses.filter(
    (course) => !enrollments.some((enrollment) => enrollment.courseId === course.id),
  ).length

  const filteredEnrollments = enrollments.filter((enrollment) => {
    const course = enrollment.course
    const searchTerm = search.trim().toLocaleLowerCase()
    const matchesSearch =
      !searchTerm ||
      `${course?.title ?? ''} ${course?.description ?? ''}`.toLocaleLowerCase().includes(searchTerm)
    const matchesStatus = enrollmentStatus === 'all' || enrollment.status === enrollmentStatus
    const matchesCategory = category === 'all' || course?.categorie === category
    const matchesLevel =
      !level ||
      Boolean(course?.niveau.toLocaleLowerCase().includes(level.toLocaleLowerCase()))

    return matchesSearch && matchesStatus && matchesCategory && matchesLevel
  })
  const enrollmentTotalPages = Math.max(
    Math.ceil(filteredEnrollments.length / enrollmentsPageSize),
    1,
  )
  const currentEnrollmentPage = Math.min(enrollmentPage, enrollmentTotalPages)
  const visibleEnrollments = filteredEnrollments.slice(
    (currentEnrollmentPage - 1) * enrollmentsPageSize,
    currentEnrollmentPage * enrollmentsPageSize,
  )
  const filteredCourses = courses.filter((course) => {
    const searchTerm = search.toLocaleLowerCase()
    const matchesSearch =
      !searchTerm ||
      `${course.title} ${course.description}`.toLocaleLowerCase().includes(searchTerm)
    const matchesCategory = category === 'all' || course.categorie === category
    const matchesLevel =
      !level || course.niveau.toLocaleLowerCase().includes(level.toLocaleLowerCase())

    return matchesSearch && matchesCategory && matchesLevel
  })
  const catalogTotalPages = Math.max(Math.ceil(filteredCourses.length / catalogPageSize), 1)
  const currentCatalogPage = Math.min(catalogPage, catalogTotalPages)
  const visibleCourses = filteredCourses.slice(
    (currentCatalogPage - 1) * catalogPageSize,
    currentCatalogPage * catalogPageSize,
  )

  return (
    <main className="student-page">
      <header className="student-page__header">
        <Link className="student-page__brand" to="/courses">
          <span className="student-page__brand-mark" aria-hidden="true">A</span>
          Academy
        </Link>
        <nav className="student-page__nav" aria-label="Navigation étudiant">
          <a href="#mes-cours">Mes cours</a>
          <a href="#catalogue-etudiant">Catalogue</a>
        </nav>
        <div className="student-page__header-actions">
          <Link className="student-page__back" to="/courses">Accueil</Link>
          {user && <LogoutButton />}
        </div>
      </header>

      <section className="student-page__content">
        {authLoading && (
          <p className="student-page__notice" role="status">Vérification de votre compte…</p>
        )}
        {!authLoading && !user && (
          <div className="student-page__notice" role="alert">
            <p>{authError || 'Connectez-vous avec un compte apprenant pour accéder à votre espace.'}</p>
            <Link to="/auth/login">Se connecter</Link>
          </div>
        )}
        {!authLoading && user && !isLearner && (
          <p className="student-page__notice" role="alert">
            Cet espace est réservé aux apprenants.
          </p>
        )}
        {!authLoading && isLearner && !user?.email_verified && user && (
          <section className="student-page__verify-card" aria-labelledby="student-verify-title">
            <div className="student-page__verify-icon" aria-hidden="true">✉</div>
            <span className="student-page__eyebrow">DERNIÈRE ÉTAPE</span>
            <h1 id="student-verify-title">Activez votre espace étudiant</h1>
            <p>
              Confirmez votre adresse <strong>{user.email}</strong> pour consulter vos cours et demander un accès.
              Ouvrez le lien reçu par e-mail, puis revenez sur cette page.
            </p>
            <button
              className="student-page__verify-button"
              type="button"
              disabled={verificationLoading}
              onClick={() => void resendVerification()}
            >
              {verificationLoading ? 'Envoi en cours…' : 'Renvoyer le lien de vérification'}
            </button>
            {verificationMessage && (
              <p className="student-page__verify-message" role="status">
                {verificationMessage} Vérifiez aussi vos courriers indésirables.
              </p>
            )}
            {verificationError && (
              <p className="student-page__verify-error" role="alert">{verificationError}</p>
            )}
          </section>
        )}

        {canAccessDashboard && (
          <>
            <div className="student-page__welcome">
              <span className="student-page__eyebrow">ESPACE ÉTUDIANT</span>
              <h1>Bonjour, {user.name}</h1>
              <p>Suivez vos demandes d’accès ou choisissez un cours pour commencer.</p>
              <span className="student-page__welcome-note">
                Votre progression commence par un premier cours.
              </span>
            </div>

            {actionError && (
              <p className="student-page__feedback student-page__feedback--error" role="alert">
                {actionError}
              </p>
            )}
            {message && (
              <p className="student-page__feedback student-page__feedback--success" role="status">
                {message}
              </p>
            )}
            {loadError && (
              <p className="student-page__feedback student-page__feedback--error" role="alert">
                {loadError}
              </p>
            )}
            {!hasLoaded && <p className="student-page__notice" role="status">Chargement de votre espace…</p>}

            {hasLoaded && !loadError && (
              <>
                <div className="student-page__stats" aria-label="Résumé de votre apprentissage">
                  <article>
                    <span>Demandes en attente</span>
                    <strong>{pendingCount}</strong>
                  </article>
                  <article>
                    <span>Inscriptions actives</span>
                    <strong>{activeCount}</strong>
                  </article>
                  <article>
                    <span>Cours terminés</span>
                    <strong>{completedCount}</strong>
                  </article>
                  <article>
                    <span>Cours disponibles</span>
                    <strong>{availableCount}</strong>
                  </article>
                </div>

                <form
                  className="student-page__filters"
                  aria-label="Filtrer mes cours et le catalogue"
                  onSubmit={submitCourseFilters}
                >
                  <label>
                    Rechercher
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      placeholder="Titre ou description"
                    />
                  </label>
                  <label>
                    Statut
                    <select
                      value={enrollmentStatusInput}
                      onChange={(event) =>
                        setEnrollmentStatusInput(event.target.value as EnrollmentStatusFilter)
                      }
                    >
                      <option value="all">Tous les statuts</option>
                      <option value="pending">En attente</option>
                      <option value="active">En cours</option>
                      <option value="completed">Terminés</option>
                      <option value="cancelled">Annulés</option>
                    </select>
                  </label>
                  <label>
                    Catégorie
                    <select
                      value={categoryInput}
                      onChange={(event) =>
                        setCategoryInput(event.target.value as CourseCategoryFilter)
                      }
                    >
                      <option value="all">Toutes</option>
                      <option value="dev">Développement</option>
                      <option value="data">Data</option>
                      <option value="other">Autre</option>
                    </select>
                  </label>
                  <label>
                    Niveau
                    <input
                      type="search"
                      value={levelInput}
                      onChange={(event) => setLevelInput(event.target.value)}
                      placeholder="Ex. débutant"
                    />
                  </label>
                  <div className="student-page__filter-actions">
                    <button className="student-page__filter-submit" type="submit">
                      Filtrer
                    </button>
                    <button
                      className="student-page__filter-reset"
                      type="button"
                      onClick={resetCourseFilters}
                    >
                      Réinitialiser
                    </button>
                  </div>
                </form>
                <p className="student-page__filter-help">
                  Recherche, catégorie et niveau s’appliquent aux deux listes. Le statut filtre uniquement « Mes cours ».
                </p>

                <section className="student-page__section" id="mes-cours">
                  <div className="student-page__section-heading">
                    <div>
                      <h2>Mes cours</h2>
                      <p>Vos demandes et inscriptions enregistrées sur la plateforme.</p>
                    </div>
                  </div>
                  <p className="student-page__filter-count" role="status">
                    {filteredEnrollments.length} résultat{filteredEnrollments.length === 1 ? '' : 's'}
                    {' '}pour ces filtres.
                  </p>
                  {enrollments.length === 0 ? (
                    <p className="student-page__empty">Vous n’avez aucune demande ni inscription pour le moment.</p>
                  ) : filteredEnrollments.length === 0 ? (
                    <p className="student-page__empty">
                      Aucun cours ne correspond à ces filtres dans « Mes cours ».
                    </p>
                  ) : (
                    <div className="student-page__grid">
                      {visibleEnrollments.map((enrollment) => (
                        <article className="student-page__course-card" key={enrollment.id}>
                          <div className="student-page__course-meta">
                            <span>{getEnrollmentStatus(enrollment.status)}</span>
                            {enrollment.course && <span>{getCategoryLabel(enrollment.course.categorie)}</span>}
                          </div>
                          <h3>{enrollment.course?.title ?? 'Cours indisponible'}</h3>
                          {enrollment.course && <p>{enrollment.course.description}</p>}
                          <Link
                            className="student-page__plan-link"
                            to={`/courses/${enrollment.courseId}/plan`}
                          >
                            Voir les détails et le plan du cours
                            <span aria-hidden="true">→</span>
                          </Link>
                          {(enrollment.status === 'active' || enrollment.status === 'completed') && (
                            <Link
                              className="student-page__course-access"
                              to={`/student/courses/${enrollment.courseId}`}
                            >
                              {enrollment.status === 'completed' ? 'Revoir le cours' : 'Accéder au cours'}
                              <span aria-hidden="true">→</span>
                            </Link>
                          )}
                          {enrollment.status === 'pending' && (
                            <p className="student-page__pending-note">
                              L’accès au contenu sera disponible après l’acceptation du professeur.
                            </p>
                          )}
                          {enrollment.status === 'pending' && (
                            <div className="student-page__pending-actions">
                              <button
                                className="student-page__enroll-button"
                                type="button"
                                disabled={busyCourseId === enrollment.courseId}
                                onClick={() => void checkEnrollmentStatus(enrollment)}
                              >
                                {busyCourseId === enrollment.courseId
                                  ? 'Vérification…'
                                  : 'Vérifier la réponse du professeur'}
                              </button>
                              <button
                                className="student-page__text-button"
                                type="button"
                                disabled={busyCourseId === enrollment.courseId}
                                onClick={() => void handleCancel(enrollment)}
                              >
                                Annuler la demande
                              </button>
                            </div>
                          )}
                          {enrollment.status === 'active' && (
                            <button
                              className="student-page__text-button"
                              type="button"
                              disabled={busyCourseId === enrollment.courseId}
                              onClick={() => void handleCancel(enrollment)}
                            >
                              Annuler l’inscription
                            </button>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                  {filteredEnrollments.length > 0 && (
                    <div className="student-page__pagination" aria-label="Pagination de mes cours">
                      <button
                        className="student-page__pagination-button"
                        type="button"
                        disabled={currentEnrollmentPage <= 1}
                        onClick={() => setEnrollmentPage(currentEnrollmentPage - 1)}
                      >
                        Précédent
                      </button>
                      <span>
                        Page {currentEnrollmentPage} sur {enrollmentTotalPages}
                        {' · '}{filteredEnrollments.length} cours
                      </span>
                      <button
                        className="student-page__pagination-button"
                        type="button"
                        disabled={currentEnrollmentPage >= enrollmentTotalPages}
                        onClick={() => setEnrollmentPage(currentEnrollmentPage + 1)}
                      >
                        Suivant
                      </button>
                    </div>
                  )}
                </section>

                <section className="student-page__section" id="catalogue-etudiant">
                  <div className="student-page__section-heading">
                    <div>
                      <h2>Catalogue des cours</h2>
                      <p>Demandez au professeur l’accès aux cours publiés qui vous intéressent.</p>
                    </div>
                  </div>
                  <p className="student-page__filter-count" role="status">
                    {filteredCourses.length} cours correspondant{filteredCourses.length === 1 ? '' : 's'}
                    {' '}dans le catalogue.
                  </p>
                  {courses.length === 0 ? (
                    <p className="student-page__empty">Aucun cours publié n’est disponible pour le moment.</p>
                  ) : filteredCourses.length === 0 ? (
                    <p className="student-page__empty">Aucun cours du catalogue ne correspond à ces filtres.</p>
                  ) : (
                    <div className="student-page__grid">
                      {visibleCourses.map((course) => {
                        const enrollment = enrollments.find(
                          (item) => item.courseId === course.id,
                        )
                        return (
                        <article className="student-page__course-card" key={course.id}>
                          <div className="student-page__course-meta">
                            <span>{getCategoryLabel(course.categorie)}</span>
                            <span>{course.niveau}</span>
                            {enrollment && (
                              <span className={`student-page__enrollment-status student-page__enrollment-status--${enrollment.status}`}>
                                {getEnrollmentStatus(enrollment.status)}
                              </span>
                            )}
                          </div>
                          <h3>{course.title}</h3>
                          <p>{course.description}</p>
                          <Link
                            className="student-page__plan-link"
                            to={`/courses/${course.id}/plan`}
                          >
                            Voir les détails et le plan du cours
                            <span aria-hidden="true">→</span>
                          </Link>
                          {enrollment ? (
                            <div className="student-page__already-enrolled" role="status">
                              <strong>
                                {enrollment.status === 'pending'
                                  ? 'Demande en attente d’approbation'
                                  : enrollment.status === 'cancelled'
                                    ? 'Demande ou inscription annulée'
                                    : enrollment.status === 'completed'
                                      ? 'Cours terminé'
                                      : 'Inscription acceptée'}
                              </strong>
                              <span>
                                {enrollment.status === 'pending'
                                  ? 'Vous pourrez suivre le cours dès que le professeur aura accepté votre demande.'
                                  : enrollment.status === 'cancelled'
                                    ? 'Une seule demande est autorisée par cours. Vous ne pouvez pas en envoyer une autre après annulation ou refus.'
                                    : enrollment.status === 'completed'
                                      ? 'Vous pouvez consulter à nouveau le contenu du cours.'
                                      : 'Vous avez accès au contenu de ce cours.'}
                              </span>
                              {(enrollment.status === 'active' || enrollment.status === 'completed') && (
                                <Link
                                  className="student-page__course-access"
                                  to={`/student/courses/${enrollment.courseId}`}
                                >
                                  {enrollment.status === 'completed' ? 'Revoir le cours' : 'Accéder au cours'}
                                  <span aria-hidden="true">→</span>
                                </Link>
                              )}
                            </div>
                          ) : (
                            <button
                              className="student-page__enroll-button"
                              type="button"
                              disabled={busyCourseId === course.id}
                              onClick={() => void handleEnroll(course)}
                            >
                              {busyCourseId === course.id ? 'Envoi…' : 'Demander l’accès'}
                            </button>
                          )}
                        </article>
                        )
                      })}
                    </div>
                  )}
                  {filteredCourses.length > 0 && (
                    <div className="student-page__pagination" aria-label="Pagination du catalogue des cours">
                      <button
                        className="student-page__pagination-button"
                        type="button"
                        disabled={currentCatalogPage <= 1}
                        onClick={() => setCatalogPage(currentCatalogPage - 1)}
                      >
                        Précédent
                      </button>
                      <span>
                        Page {currentCatalogPage} sur {catalogTotalPages}
                        {' · '}{filteredCourses.length} cours
                      </span>
                      <button
                        className="student-page__pagination-button"
                        type="button"
                        disabled={currentCatalogPage >= catalogTotalPages}
                        onClick={() => setCatalogPage(currentCatalogPage + 1)}
                      >
                        Suivant
                      </button>
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </section>
    </main>
  )
}

function getCategoryLabel(category: PublicCourse['categorie']): string {
  const labels: Record<PublicCourse['categorie'], string> = {
    dev: 'Développement',
    data: 'Data',
    other: 'Autre',
  }
  return labels[category]
}

function getEnrollmentStatus(status: StudentEnrollment['status']): string {
  const labels: Record<StudentEnrollment['status'], string> = {
    pending: 'En attente',
    active: 'En cours',
    completed: 'Terminé',
    cancelled: 'Annulé',
  }
  return labels[status]
}
