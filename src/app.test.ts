import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from './app.js'

test('GET / renders the page with revision and commit', async () => {
  const res = await app.request('/')
  assert.equal(res.status, 200)
  const html = await res.text()
  assert.match(html, /Hello, Hono!/)
  assert.match(html, /Révision/)
  assert.match(html, /Dernier commit/)
})

test('GET /health', async () => {
  const res = await app.request('/health')
  assert.equal(await res.text(), 'ok')
})
