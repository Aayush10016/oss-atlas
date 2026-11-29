interface ProjectIssueLinkProps {
  githubUrl: string
  openIssues?: number
}

function formatIssueCount(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`
  return String(count)
}

export function ProjectIssueLink({ githubUrl, openIssues }: ProjectIssueLinkProps) {
  const issuesUrl = `${githubUrl.replace(/\/+$/, '')}/issues`
  const label = openIssues === 0
    ? 'No open issues'
    : openIssues === undefined
      ? 'View issues'
      : `${formatIssueCount(openIssues)} open issues`

  return (
    <a href={issuesUrl} target="_blank" rel="noopener noreferrer" className="stat stat-link">
      <span className="stat-value">{label}</span>
      <span className="stat-label">Open Issues</span>
    </a>
  )
}
