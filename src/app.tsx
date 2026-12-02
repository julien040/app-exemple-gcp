import { Hono } from 'hono'

const version = process.env.APP_VERSION ?? 'dev'

export const app = new Hono()

app.get('/', (c) => {
  return c.html(
    <html>
      <head>
        <title>Hono App</title>
      </head>
      <body>
        <h1>Hello, Hono!</h1>
        <p>Version : <code>{version}</code></p>
        <p>Heure du serveur : <span id="time">{new Date().toISOString()}</span></p>
        <button onclick="fetch('/api/time').then(r => r.json()).then(d => document.getElementById('time').textContent = d.time)">
          Rafraîchir l'heure
        </button>
      </body>
    </html>
  )
})

app.get('/api/time', (c) => c.json({ time: new Date().toISOString(), version }))

app.get('/health', (c) => c.text('ok'))
