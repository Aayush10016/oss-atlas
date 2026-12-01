import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
after(() => server.close())

const { getProjectsForExport } = await server.ssrLoadModule('/src/services/catalogueService.ts')
const { projectsToCsv, projectsToJson } = await server.ssrLoadModule('/src/services/catalogueExport.ts')

test('exports every filtered page, retaining the health score', async () => {
  const originalFetch = globalThis.fetch
  const visited = []
  globalThis.fetch = async url => {
    const request = new URL(url)
    visited.push(request)
    const page = Number(request.searchParams.get('page'))
    return {
      ok: true,
      json: async () => ({
        content: [{ id: page, name: `Project ${page}`, healthScore: page + 70 }],
        totalPages: 22,
      }),
    }
  }
  try {
    const projects = await getProjectsForExport({ search: 'spring', language: 'Java', topic: 'api' })
    assert.deepEqual(projects.map(project => project.id), Array.from({ length: 22 }, (_, page) => String(page)))
    assert.deepEqual(projects.map(project => project.healthScore), Array.from({ length: 22 }, (_, page) => page + 70))
    assert.deepEqual(visited.map(url => url.searchParams.get('page')), Array.from({ length: 22 }, (_, page) => String(page)))
    assert.ok(visited.every(url => url.pathname.endsWith('/api/projects/search')))
    assert.ok(visited.every(url => url.searchParams.get('keyword') === 'spring'))
    assert.ok(visited.every(url => url.searchParams.get('language') === 'Java'))
    assert.ok(visited.every(url => url.searchParams.get('topic') === 'api'))
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('does not silently export a partial result when a page fails', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async url => {
    if (new URL(url).searchParams.get('page') === '1') throw new Error('offline')
    return { ok: true, json: async () => ({ content: [{ id: 1 }], totalPages: 2 }) }
  }
  try {
    await assert.rejects(getProjectsForExport(), /offline/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('CSV has the requested columns and escapes punctuation and spreadsheet formulas', () => {
  const project = {
    id: '1', name: '=SUM(1,2)', description: 'One, "two"\nthree',
    category: undefined, language: 'Java', license: 'MIT', stars: 2, forks: 0,
    healthScore: undefined, githubUrl: 'https://github.com/example/repo',
  }
  const csv = projectsToCsv([project])
  assert.equal(csv.split('\r\n')[0], 'id,name,description,category,language,license,stars,forks,health_score,github_url')
  assert.match(csv, /1,"'=SUM\(1,2\)","One, ""two""\nthree",,Java,MIT,2,0,,https:\/\/github\.com\/example\/repo/)
  assert.deepEqual(JSON.parse(projectsToJson([project]))[0].name, '=SUM(1,2)')
  assert.equal(projectsToCsv([]), 'id,name,description,category,language,license,stars,forks,health_score,github_url\r\n')
  assert.equal(projectsToJson([]), '[]')
})
