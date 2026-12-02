import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getPublicCoursePlan, type PublicCoursePlan } from './courses.api'
import './coursePlan.page.css'

export default function CoursePlanPage() {
  const { id } = useParams()
  const [course, setCourse] = useState<PublicCoursePlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) {
      setError('Le cours demandé est introuvable.')
      setLoading(false)
      return
    }

    let active = true
    void getPublicCoursePlan(id)
      .then((result) => {
        if (active) setCourse(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Impossible de charger le plan du cours.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [id])

  return (
    <main className="course-plan">
      <header className="course-plan__header">
        <Link className="course-plan__brand" to="/courses">
          <span className="course-plan__brand-mark" aria-hidden="true">A</span>
          Academy
        </Link>
        <Link className="course-plan__back" to="/courses">Retour au catalogue</Link>
      </header>

      <section className="course-plan__content">
        {loading && <p className="course-plan__notice" role="status">Chargement du plan…</p>}
        {!loading && error && <p className="course-plan__notice course-plan__notice--error" role="alert">{error}</p>}

        {!loading && !error && course && (
          <>
            <div className="course-plan__intro">
              <span className="course-plan__eyebrow">PLAN DU COURS</span>
              <h1>{course.title}</h1>
              <p>{course.description}</p>
              <div className="course-plan__metadata">
                <span>{course.niveau}</span>
                <span>Professeur : {course.teacherName || 'Non renseigné'}</span>
              </div>
            </div>

            <section className="course-plan__outline" aria-labelledby="course-plan-heading">
              <div className="course-plan__section-heading">
                <div>
                  <span className="course-plan__eyebrow">VOTRE PARCOURS</span>
                  <h2 id="course-plan-heading">Contenu du cours</h2>
                </div>
                <span>{course.modules.length} module{course.modules.length === 1 ? '' : 's'}</span>
              </div>

              {course.modules.length === 0 ? (
                <p className="course-plan__empty">Le plan de ce cours sera bientôt disponible.</p>
              ) : (
                <ol className="course-plan__modules">
                  {course.modules.map((module, index) => (
                    <li className="course-plan__module" key={module.id}>
                      <span className="course-plan__module-number">{index + 1}</span>
                      <div className="course-plan__module-content">
                        <h3>{module.title}</h3>
                        {module.lessons.length > 0 ? (
                          <ol className="course-plan__lessons">
                            {module.lessons.map((lesson) => (
                              <li key={lesson.id}>{lesson.title}</li>
                            ))}
                          </ol>
                        ) : (
                          <p>Aucune leçon n’est encore ajoutée à ce module.</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <aside className="course-plan__access">
              <div>
                <h2>Prêt à suivre ce cours ?</h2>
                <p>Connectez-vous ou créez un compte pour accéder aux leçons.</p>
              </div>
              <Link to="/auth/login">Se connecter <span aria-hidden="true">→</span></Link>
            </aside>
          </>
        )}
      </section>
    </main>
  )
}