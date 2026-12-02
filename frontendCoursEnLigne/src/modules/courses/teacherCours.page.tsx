import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import LogoutButton from '../auth/LogoutButton'
import {
  deleteCourse,
  getManagedCourseDetails,
  getManagedCoursePage,
  getPendingEnrollmentRequests,
  publishCourse,
  reviewEnrollmentRequest,
  updateCourse,
  type CourseCategory,
  type CoursePagination,
  type CourseStatus,
  type ManagedCourse,
  type ManagedCourseDetails,
  type StudentEnrollment,
} from './courses.api'
import { useCourseManagerAccess } from './courses.hooks'
import './teacherCours.page.css'

const pageSize = 10
type CourseFilter = CourseStatus | 'all'
type CategoryFilter = CourseCategory | 'all'
type FilterOption<Value extends string> = {
  value: Value
  label: string
}
type CoursesPageResult = {
  key: string
  courses: ManagedCourse[]
  pagination: CoursePagination
}

export default function TeacherCoursPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search')?.trim() ?? ''
  const { user, loading: authLoading, error: authError, canManageCourses } =
    useCourseManagerAccess()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<CourseFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [searchInput, setSearchInput] = useState(search)
  const [pageResult, setPageResult] = useState<CoursesPageResult | null>(null)
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [busyCourseId, setBusyCourseId] = useState('')
  const [openDetailsCourseId, setOpenDetailsCourseId] = useState('')
  const [selectedDetails, setSelectedDetails] = useState<ManagedCourseDetails | null>(null)
  const [loadingDetailsId, setLoadingDetailsId] = useState('')
  const [detailsError, setDetailsError] = useState('')
  const [detailsErrorCourseId, setDetailsErrorCourseId] = useState('')
  const [enrollmentRequests, setEnrollmentRequests] = useState<StudentEnrollment[]>([])
  const [loadingRequests, setLoadingRequests] = useState(true)
  const [requestsError, setRequestsError] = useState('')
  const [busyRequestId, setBusyRequestId] = useState('')
  const [editingCourseId, setEditingCourseId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [niveau, setNiveau] = useState('')
  const [categorie, setCategorie] = useState<CourseCategory>('dev')

  const queryKey = `${page}:${statusFilter}:${categoryFilter}:${search}:${reloadVersion}`
  const canReviewEnrollmentRequests = user?.role === 'teacher' || user?.role === 'admin'
  const canLoadEnrollmentRequests = canReviewEnrollmentRequests && user?.email_verified === true

  const loadEnrollmentRequests = useCallback(async (isActive: () => boolean = () => true) => {
    try {
      const requests = await getPendingEnrollmentRequests()
      if (isActive()) setEnrollmentRequests(requests)
    } catch (error: unknown) {
      if (isActive()) {
        setRequestsError(
          error instanceof Error ? error.message : 'Impossible de charger les demandes.',
        )
      }
    } finally {
      if (isActive()) setLoadingRequests(false)
    }
  }, [])

  useEffect(() => {
    if (!canLoadEnrollmentRequests) return

    let active = true
    void loadEnrollmentRequests(() => active)

    return () => {
      active = false
    }
  }, [canLoadEnrollmentRequests, loadEnrollmentRequests])

  useEffect(() => {
    if (!canManageCourses) return

    let active = true
    void getManagedCoursePage({
      page,
      perPage: pageSize,
      ...(statusFilter === 'all' ? {} : { status: statusFilter }),
      ...(categoryFilter === 'all' ? {} : { categorie: categoryFilter }),
      ...(search ? { search } : {}),
    })
      .then((result) => {
        if (active) setPageResult({ key: queryKey, ...result })
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError({
            key: queryKey,
            message: error instanceof Error ? error.message : 'Impossible de charger les cours.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [canManageCourses, categoryFilter, page, queryKey, search, statusFilter])

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  function beginEdit(course: ManagedCourse) {
    setEditingCourseId(course.id)
    setTitle(course.title)
    setDescription(course.description)
    setNiveau(course.niveau)
    setCategorie(course.categorie)
    setActionError('')
    setMessage('')
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>, courseId: string) {
    event.preventDefault()
    setBusyCourseId(courseId)
    setActionError('')
    setMessage('')

    try {
      await updateCourse(courseId, {
        title: title.trim(),
        description: description.trim(),
        niveau: niveau.trim(),
        categorie,
      })
      setReloadVersion((current) => current + 1)
      setSelectedDetails(null)
      setEditingCourseId('')
      setMessage('Les modifications du cours ont été enregistrées.')
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'La modification du cours a échoué.',
      )
    } finally {
      setBusyCourseId('')
    }
  }

  async function handlePublish(course: ManagedCourse) {
    setBusyCourseId(course.id)
    setActionError('')
    setMessage('')

    try {
      await publishCourse(course.id)
      setReloadVersion((current) => current + 1)
      setSelectedDetails(null)
      setMessage(`« ${course.title} » est publié.`)
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'La publication du cours a échoué.',
      )
    } finally {
      setBusyCourseId('')
    }
  }

  async function handleDelete(course: ManagedCourse) {
    if (!window.confirm(`Supprimer le brouillon « ${course.title} » ?`)) return

    setBusyCourseId(course.id)
    setActionError('')
    setMessage('')

    try {
      await deleteCourse(course.id)
      setReloadVersion((current) => current + 1)
      setSelectedDetails(null)
      setMessage(`Le brouillon « ${course.title} » a été supprimé.`)
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'La suppression du brouillon a échoué.',
      )
    } finally {
      setBusyCourseId('')
    }
  }

  async function handleEnrollmentRequest(
    enrollment: StudentEnrollment,
    decision: 'active' | 'cancelled',
  ) {
    setBusyRequestId(enrollment.id)
    setRequestsError('')
    setMessage('')

    try {
      await reviewEnrollmentRequest(enrollment.id, decision)
      setEnrollmentRequests((current) => current.filter((item) => item.id !== enrollment.id))
      setMessage(
        decision === 'active'
          ? `La demande de ${enrollment.user?.name ?? 'l’apprenant'} a été acceptée.`
          : `La demande de ${enrollment.user?.name ?? 'l’apprenant'} a été refusée.`,
      )
    } catch (error) {
      setRequestsError(
        error instanceof Error ? error.message : 'Impossible de traiter cette demande.',
      )
    } finally {
      setBusyRequestId('')
    }
  }

  async function toggleCourseDetails(course: ManagedCourse) {
    if (openDetailsCourseId === course.id) {
      setOpenDetailsCourseId('')
      setSelectedDetails(null)
      setDetailsError('')
      setDetailsErrorCourseId('')
      return
    }
    setOpenDetailsCourseId(course.id)
    setSelectedDetails(null)
    setDetailsError('')
    setDetailsErrorCourseId('')
    setLoadingDetailsId(course.id)
    try {
      setSelectedDetails(await getManagedCourseDetails(course.id))
    } catch (error) {
      setDetailsErrorCourseId(course.id)
      setDetailsError(
        error instanceof Error ? error.message : 'Impossible de charger les détails du cours.',
      )
    } finally {
      setLoadingDetailsId('')
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    const value = searchInput.trim()
    setSearchParams(value ? { search: value } : {})
  }

  function selectStatus(status: CourseFilter) {
    setStatusFilter(status)
    setPage(1)
  }

  function selectCategory(category: CategoryFilter) {
    setCategoryFilter(category)
    setPage(1)
  }

  const currentPage = pageResult?.key === queryKey ? pageResult : null
  const currentError = loadError?.key === queryKey ? loadError.message : ''
  const courses = currentPage?.courses ?? []
  const loadingCourses = canManageCourses && !currentPage && !currentError
  const totalPages = Math.max(currentPage?.pagination.total_pages ?? 1, 1)

  return (
    <main className="course-manage">
      <header className="course-manage__header">
        <Link className="course-manage__brand" to="/courses">
          <span className="course-manage__brand-mark" aria-hidden="true">A</span>
          Academy
        </Link>
        <div className="course-manage__header-actions">
          <Link
            className="course-manage__back"
            to={user?.role === 'admin' ? '/admin' : '/courses'}
          >
            {user?.role === 'admin' ? 'Retour à l’administration' : 'Voir le catalogue'}
          </Link>
          {user && <LogoutButton />}
        </div>
      </header>

      <section className="course-manage__content">
        <div className="course-manage__heading">
          <div>
            <span className="course-manage__eyebrow">
              ESPACE {user?.role === 'admin' ? 'ADMINISTRATEUR' : 'ENSEIGNANT'}
            </span>
            <h1>{user?.role === 'admin' ? 'Gestion des cours' : 'Espace enseignant'}</h1>
            <p>
              {user?.role === 'admin'
                ? 'Consultez et gérez tous les cours de la plateforme.'
                : 'Créez, modifiez et publiez des cours depuis un espace simple et centralisé.'}
            </p>
          </div>
          {canManageCourses && (
            <Link className="course-manage__create" to="/courses/create">
              <span aria-hidden="true">＋</span>
              Créer un cours
            </Link>
          )}
        </div>

        {authLoading && <p className="course-manage__notice" role="status">Vérification de votre compte…</p>}
        {!authLoading && !user && (
          <div className="course-manage__notice" role="alert">
            <p>{authError || 'Connectez-vous avec un compte enseignant ou administrateur pour gérer les cours.'}</p>
            <Link to="/auth/login">Se connecter</Link>
          </div>
        )}
        {!authLoading && user && !user.email_verified && (
          <p className="course-manage__notice" role="alert">
            Vérifiez votre adresse e-mail avant de gérer les cours.
          </p>
        )}
        {!authLoading && user && user.email_verified && !canManageCourses && (
          <p className="course-manage__notice" role="alert">
            La gestion des cours est réservée aux enseignants et aux administrateurs.
          </p>
        )}

        {canManageCourses && (
          <>
            {actionError && <p className="course-manage__feedback course-manage__feedback--error" role="alert">{actionError}</p>}
            {message && <p className="course-manage__feedback course-manage__feedback--success" role="status">{message}</p>}
            {currentError && <p className="course-manage__feedback course-manage__feedback--error" role="alert">{currentError}</p>}
            {canReviewEnrollmentRequests && (
              <section
                className="course-manage__requests"
                id="teacher-enrollment-requests"
                aria-labelledby="course-manage-requests-title"
              >
                <div className="course-manage__requests-heading">
                  <div>
                    <span className="course-manage__eyebrow">ACCÈS AUX COURS</span>
                    <h2 id="course-manage-requests-title">Demandes des apprenants</h2>
                  </div>
                  <div className="course-manage__requests-tools">
                    {!loadingRequests && <span>{enrollmentRequests.length} en attente</span>}
                    <button
                      className="course-manage__requests-refresh"
                      type="button"
                      disabled={loadingRequests}
                      onClick={() => {
                        setRequestsError('')
                        setLoadingRequests(true)
                        void loadEnrollmentRequests()
                      }}
                    >
                      {loadingRequests ? 'Chargement…' : 'Actualiser'}
                    </button>
                  </div>
                </div>
                {requestsError && (
                  <p className="course-manage__feedback course-manage__feedback--error" role="alert">
                    {requestsError}
                  </p>
                )}
                {loadingRequests && <p role="status">Chargement des demandes…</p>}
                {!loadingRequests && !requestsError && enrollmentRequests.length === 0 && (
                  <p className="course-manage__requests-empty" role="status">
                    Aucune demande d’accès en attente.
                  </p>
                )}
                {!loadingRequests && enrollmentRequests.length > 0 && (
                  <div className="course-manage__request-list">
                    {enrollmentRequests.map((enrollment) => (
                      <article className="course-manage__request" key={enrollment.id}>
                        <div>
                          <h3>{enrollment.course?.title ?? 'Cours indisponible'}</h3>
                          <p>
                            {enrollment.user?.name ?? 'Apprenant'}
                            {enrollment.user?.email ? ` · ${enrollment.user.email}` : ''}
                          </p>
                        </div>
                        <div className="course-manage__actions">
                          <button
                            className="course-manage__action course-manage__action--primary"
                            type="button"
                            disabled={busyRequestId === enrollment.id}
                            onClick={() => void handleEnrollmentRequest(enrollment, 'active')}
                          >
                            {busyRequestId === enrollment.id ? 'Traitement…' : 'Accepter'}
                          </button>
                          <button
                            className="course-manage__action course-manage__action--danger"
                            type="button"
                            disabled={busyRequestId === enrollment.id}
                            onClick={() => void handleEnrollmentRequest(enrollment, 'cancelled')}
                          >
                            Refuser
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
            <section className="course-manage__overview" aria-label="Résumé des cours">
              <span className="course-manage__overview-icon" aria-hidden="true">▤</span>
              <div>
                <span>Cours affichés</span>
                <strong>{currentPage ? currentPage.pagination.total : loadingCourses ? '—' : '0'}</strong>
              </div>
              <p>{currentPage ? `Page ${page} sur ${totalPages}` : 'Vos cours créés sur la plateforme'}</p>
            </section>
            <div className="course-manage__library-heading">
              <div>
                <span className="course-manage__eyebrow">VOTRE ESPACE DE TRAVAIL</span>
                <h2>{user?.role === 'admin' ? 'Cours de la plateforme' : 'Mes cours'}</h2>
              </div>
              {currentPage && currentPage.pagination.total > 0 && (
                <span className="course-manage__count">
                  {currentPage.pagination.total} cours
                </span>
              )}
            </div>
            <section className="course-manage__course-filters" aria-label="Recherche et filtres des cours">
              <form className="course-manage__search" onSubmit={submitSearch}>
                <label className="course-manage__sr-only" htmlFor="teacher-course-search">
                  Rechercher un cours
                </label>
                <input
                  id="teacher-course-search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Rechercher un cours"
                  maxLength={100}
                />
                <button className="course-manage__action course-manage__action--primary" type="submit">
                  Rechercher
                </button>
              </form>
              <div className="course-manage__filter-fields">
                <FilterDropdown
                  label="Statut"
                  value={statusFilter}
                  options={[
                    { value: 'all', label: 'Tous les statuts' },
                    { value: 'brouillon', label: 'Brouillons' },
                    { value: 'publier', label: 'Publiés' },
                    { value: 'archiver', label: 'Archivés' },
                  ]}
                  onChange={selectStatus}
                />
                <FilterDropdown
                  label="Catégorie"
                  value={categoryFilter}
                  options={[
                    { value: 'all', label: 'Toutes les catégories' },
                    { value: 'dev', label: 'Développement' },
                    { value: 'data', label: 'Data' },
                    { value: 'other', label: 'Autre' },
                  ]}
                  onChange={selectCategory}
                />
              </div>
            </section>
            {loadingCourses && (
              <p className="course-manage__notice" role="status">Chargement des cours…</p>
            )}
            {currentPage && !currentError && courses.length === 0 && (
              <div className="course-manage__empty" role="status">
                <span className="course-manage__empty-icon" aria-hidden="true">＋</span>
                <h3>{search || statusFilter !== 'all' || categoryFilter !== 'all' ? 'Aucun cours correspondant' : 'Aucun cours pour le moment'}</h3>
                <p>{search || statusFilter !== 'all' || categoryFilter !== 'all'
                  ? 'Modifiez votre recherche ou vos filtres.'
                  : 'Commencez par créer un cours pour enrichir le catalogue.'}</p>
                {search === '' && statusFilter === 'all' && categoryFilter === 'all' && (
                  <Link to="/courses/create">Créer mon premier cours</Link>
                )}
              </div>
            )}

            <div className="course-manage__list">
              {courses.map((course) => (
                <article className="course-manage__card" key={course.id}>
                  {editingCourseId === course.id ? (
                    <form
                      className="course-manage__edit-form"
                      onSubmit={(event) => void submitEdit(event, course.id)}
                    >
                      <div className="course-manage__field">
                        <label htmlFor={`title-${course.id}`}>Titre</label>
                        <input
                          id={`title-${course.id}`}
                          value={title}
                          onChange={(event) => setTitle(event.target.value)}
                          minLength={2}
                          maxLength={180}
                         
                        />
                      </div>
                      <div className="course-manage__field">
                        <label htmlFor={`description-${course.id}`}>Description</label>
                        <textarea
                          id={`description-${course.id}`}
                          value={description}
                          onChange={(event) => setDescription(event.target.value)}
                          rows={3}
                         
                        />
                      </div>
                      <div className="course-manage__edit-row">
                        <div className="course-manage__field">
                          <label htmlFor={`level-${course.id}`}>Niveau</label>
                          <input
                            id={`level-${course.id}`}
                            value={niveau}
                            onChange={(event) => setNiveau(event.target.value)}
                            minLength={2}
                           
                          />
                        </div>
                        <div className="course-manage__field">
                          <label htmlFor={`category-${course.id}`}>Catégorie</label>
                          <select
                            id={`category-${course.id}`}
                            value={categorie}
                            onChange={(event) => {
                              const value = event.target.value
                              if (value === 'dev' || value === 'data' || value === 'other') {
                                setCategorie(value)
                              }
                            }}
                          >
                            <option value="dev">Développement</option>
                            <option value="data">Data</option>
                            <option value="other">Autre</option>
                          </select>
                        </div>
                      </div>
                      <div className="course-manage__actions">
                        <button className="course-manage__action course-manage__action--primary" type="submit" disabled={busyCourseId === course.id}>
                          {busyCourseId === course.id ? 'Enregistrement…' : 'Enregistrer'}
                        </button>
                        <button className="course-manage__action" type="button" onClick={() => setEditingCourseId('')}>
                          Annuler
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="course-manage__course-top">
                        <div className="course-manage__course-mark" aria-hidden="true">
                          {getCourseMark(course.title)}
                        </div>
                        <div className="course-manage__course-main">
                          <div className="course-manage__course-meta">
                            <span>{getCategoryLabel(course.categorie)}</span>
                            <span>{course.niveau}</span>
                            <span className={`course-manage__status course-manage__status--${course.status}`}>
                              {getStatusLabel(course.status)}
                            </span>
                          </div>
                          <h2>{course.title}</h2>
                          <p>{course.description}</p>
                        </div>
                      </div>
                      <div className="course-manage__actions">
                        <button className="course-manage__action" type="button" onClick={() => beginEdit(course)}>
                          Modifier
                        </button>
                        {course.status !== 'publier' && (
                          <button
                            className="course-manage__action course-manage__action--primary"
                            type="button"
                            disabled={busyCourseId === course.id}
                            onClick={() => void handlePublish(course)}
                          >
                            {busyCourseId === course.id ? 'Publication…' : 'Publier'}
                          </button>
                        )}
                        {course.status === 'brouillon' && (
                          <button
                            className="course-manage__action course-manage__action--danger"
                            type="button"
                            disabled={busyCourseId === course.id}
                            onClick={() => void handleDelete(course)}
                          >
                            Supprimer
                          </button>
                        )}
                        {course.status === 'publier' && (
                          <Link
                            className="course-manage__action course-manage__action--primary course-manage__action-link"
                            to={`/courses/${course.id}/live`}
                          >
                            Démarrer le live
                          </Link>
                        )}
                        <button
                          className="course-manage__action"
                          type="button"
                          aria-expanded={openDetailsCourseId === course.id}
                          onClick={() => void toggleCourseDetails(course)}
                        >
                          {loadingDetailsId === course.id
                            ? 'Chargement…'
                            : openDetailsCourseId === course.id
                              ? 'Masquer les détails'
                              : 'Voir les détails'}
                        </button>
                      </div>
                      {detailsError && detailsErrorCourseId === course.id && (
                        <p className="course-manage__feedback course-manage__feedback--error" role="alert">
                          {detailsError}
                        </p>
                      )}
                      {openDetailsCourseId === course.id && selectedDetails?.id === course.id && (
                        <section className="course-manage__details" aria-label={`Détails de ${course.title}`}>
                          <h3>Détails du cours</h3>
                          <p><strong>Professeur :</strong> {selectedDetails.teacherName || 'Non renseigné'}</p>
                          {selectedDetails.modules.length === 0 ? (
                            <p>Aucun module n’a encore été ajouté à ce cours.</p>
                          ) : (
                            <ol>
                              {selectedDetails.modules.map((module) => (
                                <li key={module.id}>
                                  <strong>{module.title}</strong>
                                  {module.description && <p>{module.description}</p>}
                                  {module.lessons.length > 0 && (
                                    <ul>
                                      {module.lessons.map((lesson) => (
                                        <li key={lesson.id}>
                                          <strong>{lesson.title}</strong>
                                          {lesson.content && <p>{lesson.content}</p>}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              ))}
                            </ol>
                          )}
                        </section>
                      )}
                    </>
                  )}
                </article>
              ))}
            </div>
            {currentPage && currentPage.pagination.total > 0 && (
              <nav className="course-manage__pagination" aria-label="Pagination des cours">
                <span>
                  {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, currentPage.pagination.total)}
                  {' '}sur {currentPage.pagination.total}
                </span>
                <div>
                  <button
                    className="course-manage__action"
                    type="button"
                    disabled={page <= 1 || loadingCourses}
                    onClick={() => setPage((current) => Math.max(current - 1, 1))}
                  >
                    Précédent
                  </button>
                  <span>Page {page} / {totalPages}</span>
                  <button
                    className="course-manage__action"
                    type="button"
                    disabled={page >= totalPages || loadingCourses}
                    onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
                  >
                    Suivant
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>
    </main>
  )
}

function getCategoryLabel(category: CourseCategory): string {
  const labels: Record<CourseCategory, string> = {
    dev: 'Développement',
    data: 'Data',
    other: 'Autre',
  }
  return labels[category]
}

function getStatusLabel(status: ManagedCourse['status']): string {
  const labels: Record<ManagedCourse['status'], string> = {
    brouillon: 'Brouillon',
    publier: 'Publié',
    archiver: 'Archivé',
  }
  return labels[status]
}

function getCourseMark(title: string): string {
  return title.trim().charAt(0).toUpperCase() || 'C'
}

function FilterDropdown<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: Value
  options: FilterOption<Value>[]
  onChange: (value: Value) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const selectedLabel = options.find((option) => option.value === value)?.label ?? label

  return (
    <div className="course-manage__filter-dropdown" onKeyDown={(event) => {
      if (event.key === 'Escape') setIsOpen(false)
    }}>
      <span className="course-manage__filter-label">{label}</span>
      <button
        className="course-manage__filter-trigger"
        type="button"
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {selectedLabel}
        <span aria-hidden="true">{isOpen ? '⌃' : '⌄'}</span>
      </button>
      {isOpen && (
        <div className="course-manage__filter-menu" role="group" aria-label={`${label} options`}>
          {options.map((option) => (
            <button
              className={option.value === value ? 'is-selected' : ''}
              type="button"
              key={option.value}
              aria-pressed={option.value === value}
              onClick={() => {
                onChange(option.value)
                setIsOpen(false)
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
