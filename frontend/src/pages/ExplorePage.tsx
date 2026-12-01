import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ProjectFilters } from '../types/project'
import { useProjects } from '../hooks/useProjects'
import { ProjectCard } from '../components/ProjectCard'
import { FilterPanel } from '../components/FilterPanel'
import { Pagination } from '../components/Pagination'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { EmptyState } from '../components/EmptyState'
import { getProjectsForExport } from '../services/catalogueService'
import { projectsToCsv, projectsToJson } from '../services/catalogueExport'
import './ExplorePage.css'

export function ExplorePage() {
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState<Partial<ProjectFilters>>({
    search: searchParams.get('q') ?? '',
  })
  const [page, setPage] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const { data, loading, error, reload } = useProjects(filters, page)

  useEffect(() => {
    const q = searchParams.get('q')
    if (q) setFilters(f => ({ ...f, search: q }))
  }, [searchParams])

  function handleFiltersChange(next: Partial<ProjectFilters>) {
    setFilters(next)
    setPage(0)
    setExportError(null)
  }

  function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const q = (e.currentTarget.elements.namedItem('q') as HTMLInputElement).value
    handleFiltersChange({ ...filters, search: q })
  }

  async function handleExport(format: 'csv' | 'json') {
    setExporting(true)
    setExportError(null)
    try {
      const projects = await getProjectsForExport(filters)
      const content = format === 'csv' ? projectsToCsv(projects) : projectsToJson(projects)
      const type = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8'
      const url = URL.createObjectURL(new Blob([content], { type }))
      const link = document.createElement('a')
      link.href = url
      link.download = `oss-atlas-projects-${new Date().toISOString().slice(0, 10)}.${format}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch {
      setExportError('Export failed. Please try again when the catalogue is available.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="explore-page">
      <div className="explore-header">
        <h1>Browse Catalogue</h1>
        <p>Explore {data?.totalElements ?? '…'} open-source projects</p>
        <form className="search-form" onSubmit={handleSearch}>
          <input
            name="q"
            type="search"
            value={filters.search ?? ''}
            onChange={e => handleFiltersChange({ ...filters, search: e.target.value })}
            className="search-input"
            placeholder="Search projects…"
            aria-label="Search projects"
          />
          <button type="submit" className="search-btn">Search</button>
        </form>
      </div>

      <div className="explore-body">
        <FilterPanel filters={filters} onChange={handleFiltersChange} />
        <div className="explore-results">
          <div className="explore-export">
            <select
              aria-label="Export filtered projects"
              value=""
              disabled={exporting || loading || !!error}
              onChange={event => {
                const format = event.target.value
                if (format === 'csv' || format === 'json') void handleExport(format)
              }}
            >
              <option value="">{exporting ? 'Exporting…' : 'Export results…'}</option>
              <option value="csv">Download CSV</option>
              <option value="json">Download JSON</option>
            </select>
          </div>
          {exportError && <p className="explore-export-error" role="alert">{exportError}</p>}
          {loading && <LoadingState />}
          {error && !loading && <ErrorState message={error} onRetry={reload} />}
          {!loading && !error && data && (
            <>
              {data.content.length === 0 ? (
                <EmptyState message="No projects match your filters." />
              ) : (
                <div className="projects-grid">
                  {data.content.map(p => <ProjectCard key={p.id} project={p} />)}
                </div>
              )}
              <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
