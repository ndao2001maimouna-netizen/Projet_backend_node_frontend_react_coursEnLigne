import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  getPublicCoursePage,
  type CourseCategory,
  type CoursePagination,
  type PublicCourse,
} from './courses.api'
import { useCourseManagerAccess } from './courses.hooks'
import './courses.page.css'

const pageSize = 9
type CategoryFilter = CourseCategory | 'all'
type CoursesPageResult = {
  key: string
  courses: PublicCourse[]
  pagination: CoursePagination
}

export default function CoursesPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [categoryInput, setCategoryInput] = useState<CategoryFilter>('all')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [levelInput, setLevelInput] = useState('')
  const [level, setLevel] = useState('')
  const [pageResult, setPageResult] = useState<CoursesPageResult | null>(null)
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null)
  const { user, error: authError, canManageCourses } = useCourseManagerAccess()

  const queryKey = `${page}:${search}:${category}:${level}`

  useEffect(() => {
    let active = true

    void getPublicCoursePage({
      page,
      perPage: pageSize,
      ...(search ? { search } : {}),
      ...(category === 'all' ? {} : { categorie: category }),
      ...(level ? { niveau: level } : {}),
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
  }, [category, level, page, queryKey, search])

  function applyFilters() {
    setSearch(searchInput.trim())
    setCategory(categoryInput)
    setLevel(levelInput.trim())
    setPage(1)
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    applyFilters()
  }

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setCategoryInput('all')
    setCategory('all')
    setLevelInput('')
    setLevel('')
    setPage(1)
  }

  const currentPageResult = pageResult?.key === queryKey ? pageResult : null
  const currentError = loadError?.key === queryKey ? loadError.message : ''
  const courses = currentPageResult?.courses ?? []
  const pagination = currentPageResult?.pagination ?? null
  const loadingCourses = !currentPageResult && !currentError
  const totalPages = Math.max(pagination?.total_pages ?? 1, 1)

  return (
    <main className="courses-home">
      <header className="courses-home__header">
        <Link className="courses-home__brand" to="/courses" aria-label="Academy, accueil">
          <span className="courses-home__brand-mark" aria-hidden="true">A</span>
          <span>Academy</span>
        </Link>

        <nav className="courses-home__nav" aria-label="Navigation principale">
          <a href="#cours">Les cours</a>
        </nav>

        {canManageCourses ? (
          <Link
            className="courses-home__login"
            to={user?.role === 'admin' ? '/admin' : '/courses/manage'}
          >
            {user?.role === 'admin' ? 'Administration' : 'Gérer les cours'}
            <span aria-hidden="true">＋</span>
          </Link>
        ) : user?.role === 'learner' ? (
          <Link className="courses-home__login" to="/student">
            Mon espace étudiant
            <span aria-hidden="true">↗</span>
          </Link>
        ) : !user ? (
          <Link className="courses-home__login" to="/auth/login">
            {authError ? 'Se reconnecter' : 'Se connecter'}
            <span aria-hidden="true">↗</span>
          </Link>
        ) : null}
      </header>

      {authError && (
        <p className="courses-home__catalog-state courses-home__catalog-state--error" role="alert">
          {authError}
        </p>
      )}

      <section className="courses-home__hero" id="decouvrir">
        <div className="courses-home__hero-copy">
          <span className="courses-home__eyebrow">
            <span aria-hidden="true" />
            VOTRE ESPACE D’APPRENTISSAGE
          </span>
          <h1>Explorez nos cours. <span>Trouvez le vôtre.</span></h1>
          <p>
            Faites grandir vos compétences avec Academy. Connectez-vous pour découvrir
            les cours disponibles et retrouver votre parcours.
          </p>
          <div className="courses-home__actions">
            <Link className="courses-home__primary" to="#cours">
              Découvrir les plans de cours
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="courses-home__secondary" to="/auth/register">
              Créer un compte
            </Link>
          </div>
          <p className="courses-home__access-note">
            Consultez librement les plans de cours. Un compte est nécessaire pour suivre les leçons.
          </p>
        </div>

        <div className="courses-home__visual" aria-hidden="true">
          <div className="courses-home__visual-orbit courses-home__visual-orbit--outer" />
          <div className="courses-home__visual-orbit courses-home__visual-orbit--inner" />
          <div className="courses-home__learning-card">
            <span className="courses-home__card-kicker">LE PLAISIR D’APPRENDRE</span>
            <div className="courses-home__card-symbol">A<span>+</span></div>
            <span className="courses-home__card-caption">Un pas après l’autre.</span>
            <div className="courses-home__card-progress"><span /></div>
            <span className="courses-home__card-foot">VOTRE PROCHAIN CHAPITRE COMMENCE ICI</span>
          </div>
          <span className="courses-home__floating courses-home__floating--one">Apprendre</span>
          <span className="courses-home__floating courses-home__floating--two">Progresser</span>
        </div>
      </section>

      <section className="courses-home__catalog" id="cours">
        <div className="courses-home__section-heading">
          <span className="courses-home__eyebrow">COURS À DÉCOUVRIR</span>
          <h2>Choisissez votre prochain sujet.</h2>
          <p>Consultez le plan de chaque cours sans vous connecter.</p>
        </div>
        <form className="courses-home__filters" aria-label="Filtrer les cours" onSubmit={submitFilters}>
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
            Catégorie
            <select
              value={categoryInput}
              onChange={(event) => setCategoryInput(event.target.value as CategoryFilter)}
            >
              <option value="all">Toutes les catégories</option>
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
          <div className="courses-home__filter-actions">
            <button className="courses-home__filter-submit" type="submit">Filtrer</button>
            <button className="courses-home__filter-reset" type="button" onClick={resetFilters}>
              Réinitialiser
            </button>
          </div>
        </form>
        {loadingCourses && (
          <p className="courses-home__catalog-state" role="status">Chargement des cours…</p>
        )}
        {currentError && (
          <p className="courses-home__catalog-state courses-home__catalog-state--error" role="alert">
            {currentError}
          </p>
        )}
        {currentPageResult && (
          <p className="courses-home__catalog-count" role="status">
            {pagination?.total ?? 0} cours correspondant{pagination?.total === 1 ? '' : 's'}.
          </p>
        )}
        {!loadingCourses && !currentError && currentPageResult?.pagination.total === 0 && (
          <p className="courses-home__catalog-state" role="status">
            {search || category !== 'all' || level
              ? 'Aucun cours ne correspond à ces filtres.'
              : 'Aucun cours n’est disponible pour le moment.'}
          </p>
        )}
        {!loadingCourses && !currentError && courses.length > 0 && (
          <div className="courses-home__course-grid">
            {courses.map((course) => (
              <article className="courses-home__course-card" key={course.id}>
                <div className="courses-home__course-art" aria-hidden="true">
                  <span>{getCourseMark(course.title)}</span>
                  <i />
                  <i />
                </div>
                <div className="courses-home__course-content">
                  <div className="courses-home__course-labels">
                    <span>{getCategoryLabel(course.categorie)}</span>
                    <span>{course.niveau}</span>
                  </div>
                  <h3>{course.title}</h3>
                  <p className="courses-home__course-teacher">
                    <span>Professeur :</span> {course.teacherName || 'Non renseigné'}
                  </p>
                  <p>{course.description}</p>
                  <Link className="courses-home__course-link" to={`/courses/${course.id}/plan`}>
                    Voir le plan du cours
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
        {!loadingCourses && !currentError && pagination && pagination.total > pageSize && (
          <div className="courses-home__pagination" aria-label="Pagination des cours">
            <button
              className="courses-home__pagination-button"
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Précédent
            </button>
            <span>
              Page {page} sur {totalPages}
            </span>
            <button
              className="courses-home__pagination-button"
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              Suivant
            </button>
          </div>
        )}
        <p className="courses-home__catalog-note">
          La connexion est nécessaire uniquement pour accéder aux leçons.
        </p>
      </section>

      <footer className="courses-home__footer">
        <Link className="courses-home__brand" to="/courses" aria-label="Academy, accueil">
          <span className="courses-home__brand-mark" aria-hidden="true">A</span>
          <span>Academy</span>
        </Link>
        <span>Le savoir ouvre toutes les portes.</span>
        <Link to="/auth/login">Accéder à mon compte <span aria-hidden="true">→</span></Link>
      </footer>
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

function getCourseMark(title: string): string {
  if (/HTML|CSS/i.test(title)) return '</>'
  if (/JavaScript/i.test(title)) return 'JS'
  if (/React/i.test(title)) return 'R'
  if (/TypeScript|Node\.js/i.test(title)) return 'TS'
  return 'DEV'
}
