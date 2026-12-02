import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCurrentUser } from '../auth/auth.hooks'
import LogoutButton from '../auth/LogoutButton'
import { getEnrolledCourseContent, type ManagedCourseDetails } from './courses.api'
import './studentCourse.page.css'

export default function StudentCoursePage() {
  const { courseId } = useParams()
  const { user } = useCurrentUser()
  const [course, setCourse] = useState<ManagedCourseDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!courseId) {
      setError('Le cours demandé est introuvable.')
      setLoading(false)
      return
    }

    let active = true
    void getEnrolledCourseContent(courseId)
      .then((result) => {
        if (active) setCourse(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Impossible de charger le cours.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [courseId])

  return (
    <main className="student-course">
      <header className="student-course__header">
        <Link className="student-course__brand" to="/student">
          <span aria-hidden="true">A</span>
          Academy
        </Link>
        <div className="student-course__header-actions">
          <Link className="student-course__back" to="/student">Retour à mes cours</Link>
          {user && <LogoutButton />}
        </div>
      </header>

      <section className="student-course__content">
        {loading && <p className="student-course__notice" role="status">Chargement du cours…</p>}
        {!loading && error && (
          <div className="student-course__notice student-course__notice--error" role="alert">
            <p>{error}</p>
            <Link to="/student">Retour à mon espace étudiant</Link>
          </div>
        )}

        {!loading && !error && course && (
          <>
            <div className="student-course__intro">
              <span className="student-course__eyebrow">MON COURS</span>
              <h1>{course.title}</h1>
              <p>{course.description}</p>
              <span className="student-course__teacher">
                Professeur : {course.teacherName || 'Non renseigné'}
              </span>
              <p>
                <Link className="student-course__live-link" to={`/courses/${course.id}/live`}>
                  Accéder au live du cours
                </Link>
              </p>
            </div>

            <section className="student-course__modules" aria-labelledby="student-course-content-title">
              <span className="student-course__eyebrow">VOTRE PARCOURS</span>
              <h2 id="student-course-content-title">Contenu du cours</h2>
              {course.modules.length === 0 ? (
                <p className="student-course__empty">Le contenu de ce cours sera bientôt disponible.</p>
              ) : (
                <ol className="student-course__module-list">
                  {course.modules.map((module, index) => (
                    <li className="student-course__module" key={module.id}>
                      <span className="student-course__module-number">{index + 1}</span>
                      <div className="student-course__module-body">
                        <h3>{module.title}</h3>
                        {module.description && <p className="student-course__module-description">{module.description}</p>}
                        {module.lessons.length > 0 ? (
                          <ol className="student-course__lesson-list">
                            {module.lessons.map((lesson) => (
                              <li className="student-course__lesson" key={lesson.id}>
                                <h4>{lesson.title}</h4>
                                {lesson.content ? (
                                  <p>{lesson.content}</p>
                                ) : (
                                  <p className="student-course__lesson-empty">Le contenu de cette leçon sera bientôt disponible.</p>
                                )}
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <p className="student-course__lesson-empty">Aucune leçon n’est encore ajoutée à ce module.</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  )
}
