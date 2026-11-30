import { Link } from 'react-router-dom'
import type { Project } from '../types/project'
import { useCompare } from '../context/CompareContext'
import './ProjectCard.css'

function fmt(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function healthClass(label?: string): string {
  switch (label) {
    case 'Healthy':      return 'health-healthy'
    case 'Active':       return 'health-active'
    case 'Moderate':     return 'health-moderate'
    case 'Low Activity': return 'health-low'
    case 'Inactive':     return 'health-inactive'
    default:             return ''
  }
}

interface Props {
  project: Project
  badge?: 'indexed' | 'discovered'
  bookmarked?: boolean
  onToggleBookmark?: (project: Project) => void
}

export function ProjectCard({ project, badge, bookmarked, onToggleBookmark }: Props) {
  const { isSelected, toggle, atMax } = useCompare()
  const selected = isSelected(project.id)
  const isExternal = String(project.id).startsWith('http')

  const inner = (
    <>
      <div className="card-header">
        <span className="card-name">{project.name}</span>
        <div className="card-header-actions">
          {onToggleBookmark && (
            <button
              className={`card-bookmark${bookmarked ? ' card-bookmark--on' : ''}`}
              onClick={e => { e.preventDefault(); e.stopPropagation(); onToggleBookmark(project) }}
              title={bookmarked ? 'Remove bookmark' : 'Bookmark this project'}
              aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this project'}
            >
              <svg viewBox="0 0 12 15" fill={bookmarked ? 'currentColor' : 'none'} aria-hidden="true">
                <path d="M2 1.5h8a.5.5 0 01.5.5v11l-4.5-2.8L1.5 13V2a.5.5 0 01.5-.5z"
                  stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
              </svg>
            </button>
          )}
          <div className="card-badges">
            {project.healthLabel && (
              <span className={`card-badge health-badge ${healthClass(project.healthLabel)}`}>
                {project.healthLabel}
              </span>
            )}
            {badge && (
              <span className={`card-badge badge-${badge}`}>
                {badge === 'indexed' ? 'Indexed' : 'Discovered'}
              </span>
            )}
          </div>
        </div>
      </div>
      <p className="card-desc">{project.description}</p>
      <div className="card-meta">
        {project.category && <span className="card-tag tag-category">{project.category}</span>}
        <span className="card-tag tag-licence">{project.license}</span>
        <span className="card-lang">{project.language}</span>
      </div>
      {(project.topics?.length ?? 0) > 0 && (
        <div className="card-topics">
          {project.topics.slice(0, 4).map(t => (
            <span key={t} className="topic-chip">{t}</span>
          ))}
          {project.topics.length > 4 && (
            <span className="topic-more">+{project.topics.length - 4}</span>
          )}
        </div>
      )}
      <div className="card-stats">
        <span className="card-stat">
          <svg viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M7 1l1.6 3.3 3.6.5-2.6 2.6.6 3.6L7 9.3l-3.2 1.7.6-3.6L2 4.8l3.6-.5L7 1z"
              stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
          </svg>
          {fmt(project.stars)}
        </span>
        <span className="card-stat">
          <svg viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <circle cx="4" cy="3" r="1.5" stroke="currentColor" strokeWidth="1.2"/>
            <circle cx="10" cy="3" r="1.5" stroke="currentColor" strokeWidth="1.2"/>
            <circle cx="7" cy="11" r="1.5" stroke="currentColor" strokeWidth="1.2"/>
            <path d="M4 4.5v2a3 3 0 003 3M10 4.5v2a3 3 0 01-3 3"
              stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
          {fmt(project.forks)}
        </span>
        {project.openIssues !== undefined && (
          <span className="card-stat">
            <svg viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.2"/>
              <path d="M7 4.5v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
            {fmt(project.openIssues)}
          </span>
        )}
      </div>
    </>
  )

  if (isExternal) {
    return (
      <div className="project-card-wrapper">
        <a href={project.githubUrl} target="_blank" rel="noreferrer" className="project-card">
          {inner}
        </a>
        <button
          className={`compare-toggle ${selected ? 'compare-toggle-active' : ''}`}
          disabled={!selected && atMax}
          onClick={e => { e.preventDefault(); toggle(project) }}
          aria-label={selected ? `Remove ${project.name} from comparison` : `Add ${project.name} to comparison`}
          title={!selected && atMax ? 'Maximum 3 projects' : selected ? 'Remove from compare' : 'Add to compare'}
        >
          {selected ? '✓' : '+'}
        </button>
      </div>
    )
  }

  return (
    <div className="project-card-wrapper">
      <Link to={`/projects/${project.id}`} className="project-card">
        {inner}
      </Link>
      <button
        className={`compare-toggle ${selected ? 'compare-toggle-active' : ''}`}
        disabled={!selected && atMax}
        onClick={e => { e.preventDefault(); toggle(project) }}
        aria-label={selected ? `Remove ${project.name} from comparison` : `Add ${project.name} to comparison`}
        title={!selected && atMax ? 'Maximum 3 projects' : selected ? 'Remove from compare' : 'Add to compare'}
      >
        {selected ? '✓' : '+'}
      </button>
    </div>
  )
}
