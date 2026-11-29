import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
after(() => server.close())

const { ProjectIssueLink } = await server.ssrLoadModule('/src/components/ProjectIssueLink.tsx')
const { getProjectById } = await server.ssrLoadModule('/src/services/catalogueService.ts')

test('links to GitHub issues in a new tab and names zero open issues', () => {
  const html = renderToStaticMarkup(createElement(ProjectIssueLink, {
    githubUrl: 'https://github.com/example/repo/',
    openIssues: 0,
  }))

  assert.match(html, /href="https:\/\/github\.com\/example\/repo\/issues"/)
  assert.match(html, /target="_blank"/)
  assert.match(html, /rel="noopener noreferrer"/)
  assert.match(html, /No open issues/)
})

test('shows the issue count or a link when the count is unavailable', () => {
  const props = { githubUrl: 'https://github.com/example/repo' }
  const counted = renderToStaticMarkup(createElement(ProjectIssueLink, { ...props, openIssues: 12 }))
  const unknown = renderToStaticMarkup(createElement(ProjectIssueLink, props))

  assert.match(counted, /12 open issues/)
  assert.match(unknown, /View issues/)
})

test('maps the API openIssues value into the project detail model', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ id: 1, name: 'repo', githubUrl: 'https://github.com/example/repo', openIssues: 7 }),
  })

  try {
    const project = await getProjectById('1')
    assert.equal(project.openIssues, 7)
  } finally {
    globalThis.fetch = originalFetch
  }
})
