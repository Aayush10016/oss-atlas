import type { Project, ProjectFilters, PagedResponse } from '../types/project'
import { fetchJson, API_URLS } from './apiClient'

interface RawProject {
  id: number | string
  name?: string
  description?: string
  githubUrl?: string
  repositoryUrl?: string
  owner?: string
  language?: string
  license?: string
  stars?: number
  forks?: number
  healthScore?: number
  topics?: string[] | null
  tags?: string[] | null
  lastUpdated?: string
  updatedAt?: string
  category?: string
  homepage?: string
}

function ownerFromUrl(url: string): string {
  const m = url.match(/github\.com\/([^/]+)/i)
  return m ? m[1] : ''
}

function toProject(p: RawProject): Project {
  const githubUrl = p.githubUrl ?? p.repositoryUrl ?? ''
  return {
    id: String(p.id),
    name: p.name ?? '',
    description: p.description ?? '',
    githubUrl,
    owner: p.owner ?? ownerFromUrl(githubUrl),
    language: p.language ?? '',
    license: (p.license as Project['license']) ?? 'Other',
    stars: p.stars ?? 0,
    forks: p.forks ?? 0,
    healthScore: p.healthScore,
    topics: p.topics ?? p.tags ?? [],
    lastUpdated: p.lastUpdated ?? p.updatedAt ?? '',
    category: p.category as Project['category'] | undefined,
    homepage: p.homepage,
  }
}

function applyFilters(projects: Project[], filters: Partial<ProjectFilters>): Project[] {
  return projects.filter(p => {
    if (filters.search) {
      const q = filters.search.toLowerCase()
      const hit =
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.language.toLowerCase().includes(q) ||
        p.topics.some(t => t.toLowerCase().includes(q))
      if (!hit) return false
    }
    if (filters.language && p.language.toLowerCase() !== filters.language.toLowerCase()) return false
    if (filters.license && p.license !== filters.license) return false
    if (filters.topic) {
      const t = filters.topic.toLowerCase()
      if (!p.topics.some(tag => tag.toLowerCase().includes(t))) return false
    }
    return true
  })
}

function paginate(projects: Project[], page: number, size: number): PagedResponse<Project> {
  const start = page * size
  return {
    content: projects.slice(start, start + size),
    totalElements: projects.length,
    totalPages: Math.max(1, Math.ceil(projects.length / size)),
    page,
    size,
  }
}

function mapPage(
  raw: PagedResponse<RawProject> & { number?: number },
  page: number,
  size: number,
): PagedResponse<Project> {
  return {
    content: (raw.content ?? []).map(toProject),
    totalElements: raw.totalElements,
    totalPages: raw.totalPages,
    page: raw.number ?? raw.page ?? page,
    size: raw.size ?? size,
  }
}

let cache: { at: number; data: Project[] } | null = null
const CACHE_TTL_MS = 15_000

async function fetchAllProjects(): Promise<Project[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.data
  const size = 100
  const first = await fetchJson<PagedResponse<RawProject> & { number?: number }>(
    `${API_URLS.CATALOGUE_BASE}/api/projects?page=0&size=${size}`,
  )
  const raw = [...first.content]
  const totalPages = Math.min(first.totalPages ?? 1, 20)
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        fetchJson<PagedResponse<RawProject>>(
          `${API_URLS.CATALOGUE_BASE}/api/projects?page=${i + 1}&size=${size}`,
        ),
      ),
    )
    rest.forEach(r => raw.push(...r.content))
  }
  const data = raw.map(toProject)
  cache = { at: Date.now(), data }
  return data
}

export async function getProjects(
  filters: Partial<ProjectFilters> = {},
  page = 0,
  size = 12,
): Promise<PagedResponse<Project>> {
  const hasFilters = !!(filters.search || filters.language || filters.license || filters.topic)

  if (hasFilters) {
    try {
      const params = new URLSearchParams({ page: String(page), size: String(size) })
      if (filters.search) params.set('keyword', filters.search)
      if (filters.language) params.set('language', filters.language)
      if (filters.license) params.set('license', filters.license)
      if (filters.topic) params.set('topic', filters.topic)
      const raw = await fetchJson<PagedResponse<RawProject> & { number?: number }>(
        `${API_URLS.CATALOGUE_BASE}/api/projects/search?${params}`,
      )
      return mapPage(raw, page, size)
    } catch {
      const all = await fetchAllProjects()
      return paginate(applyFilters(all, filters), page, size)
    }
  }

  // No filters: plain listing, with client-side fallback.
  try {
    const params = new URLSearchParams({
      page: String(page),
      size: String(size),
      sortBy: 'createdAt',
      direction: 'desc',
    })
    const raw = await fetchJson<PagedResponse<RawProject> & { number?: number }>(
      `${API_URLS.CATALOGUE_BASE}/api/projects?${params}`,
    )
    return mapPage(raw, page, size)
  } catch {
    const all = await fetchAllProjects()
    return paginate(all, page, size)
  }
}

/** Export must use the complete server result set, never the capped fallback cache. */
export async function getProjectsForExport(filters: Partial<ProjectFilters> = {}): Promise<Project[]> {
  const size = 100
  const params = new URLSearchParams({ page: '0', size: String(size), sortBy: 'createdAt', direction: 'desc' })
  const hasFilters = !!(filters.search || filters.language || filters.license || filters.topic)
  if (filters.search) params.set('keyword', filters.search)
  if (filters.language) params.set('language', filters.language)
  if (filters.license) params.set('license', filters.license)
  if (filters.topic) params.set('topic', filters.topic)
  const endpoint = hasFilters ? '/search' : ''
  const pageUrl = () => `${API_URLS.CATALOGUE_BASE}/api/projects${endpoint}?${params}`
  const first = await fetchJson<PagedResponse<RawProject>>(pageUrl())
  const projects = first.content.map(toProject)
  for (let page = 1; page < first.totalPages; page++) {
    params.set('page', String(page))
    const next = await fetchJson<PagedResponse<RawProject>>(pageUrl())
    projects.push(...next.content.map(toProject))
  }
  return projects
}

export async function getProjectById(id: string): Promise<Project> {
  const raw = await fetchJson<RawProject>(`${API_URLS.CATALOGUE_BASE}/api/projects/${id}`)
  return toProject(raw)
}

export async function getProjectReadme(id: string): Promise<string | null> {
  try {
    const res = await fetch(`${API_URLS.CATALOGUE_BASE}/api/projects/${id}/readme`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    return res.text()
  } catch {
    return null
  }
}
