import type { Project } from '../types/project'

const CSV_COLUMNS = [
  'id', 'name', 'description', 'category', 'language', 'license',
  'stars', 'forks', 'health_score', 'github_url',
] as const

function csvCell(value: string | number | undefined): string {
  let text = String(value ?? '')
  // Spreadsheet programs may evaluate untrusted repository text as a formula.
  if (/^\s*[=+@-]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function projectsToCsv(projects: Project[]): string {
  const rows = projects.map(project => [
    project.id, project.name, project.description, project.category,
    project.language, project.license, project.stars, project.forks,
    project.healthScore, project.githubUrl,
  ].map(csvCell).join(','))
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n'
}

export function projectsToJson(projects: Project[]): string {
  return JSON.stringify(projects, null, 2)
}
