import type { ReactNode } from 'react'
import './KpiTuile.css'

interface Props {
  label: string
  valeur: ReactNode
  sous?: ReactNode
  badge?: string
  badgeTon?: 'green' | 'red' | 'amber' | 'violet' | 'blue' | 'muted'
  icone?: ReactNode
  ton?: 'defaut' | 'hero' | 'ok' | 'alerte' | 'info'
  sparkline?: number[]
  rang?: number
}

const SPARKLINE_DEFAUT = [28, 22, 34, 26, 42, 38, 52]

function cheminSparkline(points: number[]): string {
  const serie = points.length >= 2 ? points : SPARKLINE_DEFAUT
  const min = Math.min(...serie)
  const max = Math.max(...serie)
  const span = max - min || 1
  const w = 48
  const h = 18
  return serie
    .map((v, i) => {
      const x = (i / (serie.length - 1)) * w
      const y = h - 2 - ((v - min) / span) * (h - 4)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

function KpiTuile({
  label,
  valeur,
  sous,
  badge,
  badgeTon = 'green',
  icone,
  ton = 'defaut',
  sparkline,
  rang = 0,
}: Props) {
  return (
    <article
      className={`tuile tuile-${ton}`}
      style={{ animationDelay: `${rang * 0.04}s` }}
    >
      <div className="tuile-entete">
        <div className="tuile-entete-gauche">
          <span className="tuile-label">{label}</span>
          <strong className="tuile-valeur">{valeur}</strong>
        </div>
        {icone && <span className="tuile-icone">{icone}</span>}
      </div>

      <div className="tuile-pied">
        <div className="tuile-meta">
          {badge && <span className={`pill pill-${badgeTon}`}>{badge}</span>}
          {sous && <span className="tuile-sous">{sous}</span>}
        </div>

        <svg
          className="tuile-spark"
          viewBox="0 0 48 18"
          width="48"
          height="18"
          aria-hidden="true"
        >
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={cheminSparkline(sparkline ?? SPARKLINE_DEFAUT)}
          />
        </svg>
      </div>
    </article>
  )
}

export default KpiTuile
