import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from './app.js'

test('GET / renders the page', async () => {
  const res = await app.request('/')
  assert.equal(res.status, 200)
  assert.match(await res.text(), /Hello, Hono!/)
})

test('GET /api/time returns a valid date', async () => {
  const res = await app.request('/api/time')
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(!Number.isNaN(Date.parse(body.time)))
})

test('GET /health', async () => {
  const res = await app.request('/health')
  assert.equal(await res.text(), 'ok')
})
