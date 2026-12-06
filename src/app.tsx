import { readFileSync } from 'node:fs'
import { Hono } from 'hono'

const version = process.env.APP_VERSION ?? 'dev'
// Set by Cloud Run on each revision.
const revision = process.env.K_REVISION ?? 'local'

// commit.txt is written by Cloud Build (git log -1): sha, author, date, message.
const commit = { sha: '-', author: '-', date: '-', message: 'build local' }
try {
  const [sha, author, date, message] = readFileSync('commit.txt', 'utf8').trim().split('\n')
  Object.assign(commit, { sha, author, date: new Date(date).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }), message })
} catch {}

export const app = new Hono()

app.get('/', (c) => {
  return c.html(
    <html>
      <head>
        <title>Hono App</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>{`
          body { margin: 0; min-height: 100vh; display: grid; place-items: center;
                 background: #f6f1e7; color: #2b2622; font-family: system-ui, sans-serif; }
          main { background: #fffdf8; padding: 2rem 2.5rem; border-radius: 16px;
                 box-shadow: 0 4px 24px rgb(0 0 0 / .06); text-align: center; }
          h1 { margin-top: 0; }
          hr { border: 0; border-top: 1px solid #eee5d6; margin: 1.5rem 0; }
          code { background: #f0e9dc; padding: .1rem .4rem; border-radius: 6px; }
          button { font: inherit; padding: .5rem 1rem; border: 0; border-radius: 8px;
                   background: #2b2622; color: #f6f1e7; cursor: pointer; }
        `}</style>
      </head>
      <body>
        <main>
          <h1>Hello, Hono!</h1>
          <p>Version : <code>{version}</code></p>
          <p>Révision : <code>{revision}</code></p>
          <p>Heure du serveur : {new Date().toISOString()}</p>
          <hr />
          <p>Dernier commit : <code>{commit.sha}</code> « {commit.message} »</p>
          <p>par {commit.author}, le {commit.date}</p>
        </main>
      </body>
    </html>
  )
})

app.get('/health', (c) => c.text('ok'))
