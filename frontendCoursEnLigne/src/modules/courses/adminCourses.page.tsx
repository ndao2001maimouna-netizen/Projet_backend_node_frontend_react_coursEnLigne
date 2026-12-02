import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import LogoutButton from '../auth/LogoutButton'
import { useCourseManagerAccess } from './courses.hooks'
import {
  getManagedCoursePage,
  type CoursePagination,
  type CourseStatus,
  type ManagedCourse,
} from './courses.api'
import './adminCourses.page.css'

const pageSize = 12

type StatusFilter = CourseStatus | 'all'
type CoursesPageResult = {
  key: string
  courses: ManagedCourse[]
  pagination: CoursePagination
}

export default function AdminCoursesPage() {
  const { user, loading: authLoading, error: authError } = useCourseManagerAccess()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [pageResult, setPageResult] = useState<CoursesPageResult | null>(null)
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null)

  const isAdmin = user?.role === 'admin'
  const canView = isAdmin && user.email_verified
  const queryKey = `${page}:${statusFilter}:${search}`

  useEffect(() => {
    if (!canView) return

    let active = true
    void getManagedCoursePage({
      page,
      perPage: pageSize,
      ...(statusFilter === 'all' ? {} : { status: statusFilter }),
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
  }, [canView, page, queryKey, search, statusFilter])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  function selectStatus(status: StatusFilter) {
    setStatusFilter(status)
    setPage(1)
  }

  const currentPage = pageResult?.key === queryKey ? pageResult : null
  const currentError = loadError?.key === queryKey ? loadError.message : ''
  const loadingCourses = canView && !currentPage && !currentError
  const totalPages = Math.max(currentPage?.pagination.total_pages ?? 1, 1)

  return (
    <main className="admin-courses">
      <header className="admin-courses__header">
        <Link className="admin-courses__brand" to="/courses">
          <span className="admin-courses__brand-mark" aria-hidden="true">A</span>
          Academy
        </Link>
        <div className="admin-courses__header-right">
          <span className="admin-courses__role">Administrateur</span>
          <Link className="admin-courses__catalog-link" to="/courses">Voir le catalogue</Link>
          {user && <LogoutButton />}
        </div>
      </header>

      <section className="admin-courses__content">
        {!authLoading && !user && (
          <div className="admin-courses__notice" role="alert">
            <p>{authError || 'Connectez-vous avec un compte administrateur pour consulter tous les cours.'}</p>
            <Link to="/auth/login">Se connecter</Link>
          </div>
        )}
        {authLoading && <p className="admin-courses__notice" role="status">Vérification de votre compte…</p>}
        {!authLoading && user && !user.email_verified && (
          <p className="admin-courses__notice" role="alert">
            Vérifiez votre adresse e-mail pour accéder à l’espace administrateur.
          </p>
        )}
        {!authLoading && user && user.email_verified && !isAdmin && (
          <p className="admin-courses__notice" role="alert">
            Cet espace est réservé aux administrateurs.
          </p>
        )}

        {canView && (
          <>
            <section className="admin-courses__hero">
              <div>
                <span className="admin-courses__eyebrow">ESPACE ADMINISTRATEUR</span>
                <h1>Tous les cours, au même endroit.</h1>
                <p>Consultez les cours publiés, les brouillons et les cours archivés.</p>
              </div>
              <Link className="admin-courses__create" to="/courses/create">
                <span aria-hidden="true">＋</span>
                Créer un cours
              </Link>
              <div className="admin-courses__hero-orbit" aria-hidden="true" />
            </section>

            <section className="admin-courses__overview" aria-label="Résumé du catalogue">
              <div className="admin-courses__overview-icon" aria-hidden="true">▤</div>
              <div>
                <span>{statusFilter === 'all' ? 'Cours dans le catalogue' : `Cours ${getStatusLabel(statusFilter).toLowerCase()}`}</span>
                <strong>
                  {currentPage ? currentPage.pagination.total : loadingCourses ? '—' : '0'}
                </strong>
              </div>
              <p>
                {currentPage
                  ? `Page ${currentPage.pagination.page} sur ${totalPages}`
                  : 'Vue complète des cours gérés par la plateforme'}
              </p>
            </section>

            <section className="admin-courses__library" aria-labelledby="admin-courses-title">
              <div className="admin-courses__section-heading">
                <div>
                  <span className="admin-courses__eyebrow">CATALOGUE COMPLET</span>
                  <h2 id="admin-courses-title">Tous les cours</h2>
                </div>
                <form className="admin-courses__search" onSubmit={submitSearch}>
                  <label className="admin-courses__sr-only" htmlFor="admin-course-search">
                    Rechercher un cours
                  </label>
                  <input
                    id="admin-course-search"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Rechercher un cours"
                    maxLength={100}
                  />
                  <button type="submit">Rechercher</button>
                </form>
              </div>

              <div className="admin-courses__filters" aria-label="Filtrer par statut">
                {(['all', 'brouillon', 'publier', 'archiver'] as const).map((status) => (
                  <button
                    className={statusFilter === status ? 'is-selected' : ''}
                    type="button"
                    key={status}
                    aria-pressed={statusFilter === status}
                    onClick={() => selectStatus(status)}
                  >
                    {status === 'all' ? 'Tous' : getStatusFilterLabel(status)}
                  </button>
                ))}
              </div>

              {currentError && <p className="admin-courses__error" role="alert">{currentError}</p>}
              {loadingCourses && <p className="admin-courses__empty" role="status">Chargement du catalogue…</p>}
              {currentPage && currentPage.courses.length === 0 && (
                <p className="admin-courses__empty" role="status">Aucun cours ne correspond à ces filtres.</p>
              )}
              {currentPage && currentPage.courses.length > 0 && (
                <>
                  <div className="admin-courses__list">
                    {currentPage.courses.map((course) => (
                      <article className="admin-courses__course" key={course.id}>
                        <div className="admin-courses__course-mark" aria-hidden="true">
                          {getCourseMark(course.title)}
                        </div>
                        <div className="admin-courses__course-info">
                          <div className="admin-courses__course-meta">
                            <span>{getCategoryLabel(course.categorie)}</span>
                            <span>{course.niveau}</span>
                          </div>
                          <h3>{course.title}</h3>
                          <p>{course.description}</p>
                        </div>
                        <div className="admin-courses__course-side">
                          <span className={`admin-courses__status admin-courses__status--${course.status}`}>
                            {getStatusLabel(course.status)}
                          </span>
                          {course.status === 'publier' && (
                            <Link
                              to={`/courses/${course.id}/live`}
                              aria-label={`Démarrer le live de ${course.title}`}
                            >
                              Live
                            </Link>
                          )}
                          <Link
                            to={`/courses/manage?search=${encodeURIComponent(course.title)}`}
                            aria-label={`Gérer le cours ${course.title}`}
                          >
                            Gérer <span aria-hidden="true">→</span>
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>

                  <nav className="admin-courses__pagination" aria-label="Pages du catalogue">
                    <span>
                      {currentPage.pagination.total === 0
                        ? 'Aucun résultat'
                        : `${(page - 1) * pageSize + 1}–${Math.min(
                            page * pageSize,
                            currentPage.pagination.total,
                          )} sur ${currentPage.pagination.total}`}
                    </span>
                    <div>
                      <button
                        type="button"
                        disabled={page <= 1 || loadingCourses}
                        onClick={() => setPage((current) => Math.max(current - 1, 1))}
                      >
                        Précédent
                      </button>
                      <span>Page {page} / {totalPages}</span>
                      <button
                        type="button"
                        disabled={page >= totalPages || loadingCourses}
                        onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
                      >
                        Suivant
                      </button>
                    </div>
                  </nav>
                </>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  )
}

function getStatusLabel(status: CourseStatus): string {
  const labels: Record<CourseStatus, string> = {
    brouillon: 'Brouillon',
    publier: 'Publié',
    archiver: 'Archivé',
  }
  return labels[status]
}

function getStatusFilterLabel(status: CourseStatus): string {
  const labels: Record<CourseStatus, string> = {
    brouillon: 'Brouillons',
    publier: 'Publiés',
    archiver: 'Archivés',
  }
  return labels[status]
}

function getCategoryLabel(category: ManagedCourse['categorie']): string {
  const labels: Record<ManagedCourse['categorie'], string> = {
    dev: 'Développement',
    data: 'Data',
    other: 'Autre',
  }
  return labels[category]
}

function getCourseMark(title: string): string {
  if (/HTML|CSS/i.test(title)) return '</>'
  if (/JavaScript/i.test(title)) return 'JS'
  if (/React/i.test(title)) return 'R'
  if (/TypeScript|Node\.js/i.test(title)) return 'TS'
  return 'CO'
}
