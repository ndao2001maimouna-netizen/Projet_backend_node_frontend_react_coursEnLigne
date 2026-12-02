import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import LogoutButton from '../auth/LogoutButton'
import {
  createCourse,
  type CourseCategory,
  type CourseStatus,
} from './courses.api'
import { useCourseManagerAccess } from './courses.hooks'
import './courseCreate.page.css'

export default function CourseCreatePage() {
  const { user, loading: authLoading, error: authError, canManageCourses } =
    useCourseManagerAccess()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [niveau, setNiveau] = useState('')
  const [categorie, setCategorie] = useState<CourseCategory>('dev')
  const [status, setStatus] = useState<CourseStatus>('brouillon')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError('')
    setSuccessMessage('')
    setSubmitting(true)

    try {
      const course = await createCourse({
        title: title.trim(),
        description: description.trim(),
        niveau: niveau.trim(),
        categorie,
        status,
      })
      setSuccessMessage(
        course.status === 'publier'
          ? 'Le cours a été créé et publié.'
          : 'Le cours a été créé comme brouillon.',
      )
      setTitle('')
      setDescription('')
      setNiveau('')
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'La création du cours a échoué.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="course-create">
      <header className="course-create__header">
        <Link className="course-create__brand" to="/courses">
          <span className="course-create__brand-mark" aria-hidden="true">A</span>
          Academy
        </Link>
        <div className="course-create__header-actions">
          <Link
            className="course-create__back"
            to={user?.role === 'admin' ? '/admin' : '/courses/manage'}
          >
            {user?.role === 'admin' ? 'Retour à l’administration' : 'Retour à la gestion'}
          </Link>
          {user && <LogoutButton />}
        </div>
      </header>

      <section className="course-create__content" aria-labelledby="course-create-title">
        <span className="course-create__eyebrow">GESTION DES COURS</span>
        <h1 id="course-create-title">Créer un cours</h1>
        <p className="course-create__intro">
          Renseignez les informations du cours. Vous pourrez le publier maintenant ou le garder en brouillon.
        </p>

        {authLoading && <p className="course-create__notice" role="status">Vérification de votre compte…</p>}

        {!authLoading && !user && (
          <div className="course-create__notice" role="alert">
            <p>{authError || 'Connectez-vous avec un compte enseignant ou administrateur pour créer un cours.'}</p>
            <Link to="/auth/login">Se connecter</Link>
          </div>
        )}

        {!authLoading && user && !user.email_verified && (
          <p className="course-create__notice" role="alert">
            Vérifiez votre adresse e-mail avant de créer un cours.
          </p>
        )}

        {!authLoading && user && user.email_verified && !canManageCourses && (
          <p className="course-create__notice" role="alert">
            La création de cours est réservée aux enseignants et aux administrateurs.
          </p>
        )}

        {canManageCourses && (
          <form className="course-create__form" onSubmit={submitForm}>
            <div className="course-create__field">
              <label htmlFor="course-title">Titre du cours</label>
              <input
                id="course-title"
                name="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                minLength={2}
                maxLength={180}
                
              />
            </div>

            <div className="course-create__field">
              <label htmlFor="course-description">Description</label>
              <textarea
                id="course-description"
                name="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={5}
                
              />
            </div>

            <div className="course-create__fields-row">
              <div className="course-create__field">
                <label htmlFor="course-level">Niveau</label>
                <input
                  id="course-level"
                  name="niveau"
                  value={niveau}
                  onChange={(event) => setNiveau(event.target.value)}
                  minLength={2}
                  maxLength={100}
                  placeholder="Ex. Débutant"
                  
                />
              </div>

              <div className="course-create__field">
                <label htmlFor="course-category">Catégorie</label>
                <select
                  id="course-category"
                  name="categorie"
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

            <div className="course-create__field">
              <label htmlFor="course-status">Publication</label>
              <select
                id="course-status"
                name="status"
                value={status}
                onChange={(event) => {
                  const value = event.target.value
                  if (value === 'brouillon' || value === 'publier' || value === 'archiver') {
                    setStatus(value)
                  }
                }}
              >
                <option value="brouillon">Enregistrer comme brouillon</option>
                <option value="publier">Publier maintenant</option>
              </select>
            </div>

            {submitError && <p className="course-create__error" role="alert">{submitError}</p>}
            {successMessage && <p className="course-create__success" role="status">{successMessage}</p>}

            <button className="course-create__submit" type="submit" disabled={submitting}>
              {submitting ? 'Création en cours…' : 'Créer le cours'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
