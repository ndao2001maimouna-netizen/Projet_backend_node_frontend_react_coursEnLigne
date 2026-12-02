import { Link } from 'react-router-dom'

export default function AuthBanier() {
  return (
    <section className="auth-banner" aria-label="Présentation de la plateforme">
      <Link
        className="auth-banner__brand"
        to="/courses"
        aria-label="Academy, accueil"
      >
        <span className="auth-banner__brand-mark" aria-hidden="true">
          A
        </span>
        <span>Academy</span>
      </Link>

      <div className="auth-banner__content">
        <span className="auth-banner__eyebrow">APPRENEZ À VOTRE RYTHME</span>
        <h1>Le savoir ouvre toutes les portes.</h1>
        <p>
          Retrouvez vos cours, suivez votre progression et continuez à apprendre où que vous soyez.
        </p>
        <div className="auth-banner__note">
          <span aria-hidden="true">✦</span>
          <span>Votre espace d’apprentissage, toujours à portée de main.</span>
        </div>
      </div>

      <span className="auth-banner__footer">Une plateforme pensée pour votre réussite.</span>
    </section>
  )
}
