#!/usr/bin/env node
/**
 * One-time helper: turns your Google OAuth client into a refresh token.
 *
 *   node scripts/get-google-token.mjs
 *
 * It opens Google in your browser, you approve access to Drive, and it prints
 * the GOOGLE_REFRESH_TOKEN line to paste into .env.
 *
 * Nothing is sent anywhere except Google. The token stays on this machine.
 */
import http from 'node:http'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { exec } from 'node:child_process'
import fs from 'node:fs'

const PORT = 53682
const REDIRECT_URI = `http://localhost:${PORT}/callback`
// drive.file = this app may only touch files it created. It cannot read the
// rest of your Drive, which is the narrowest scope that still works here.
const SCOPE = 'https://www.googleapis.com/auth/drive.file'

function readEnvFile() {
  const values = {}
  for (const file of ['.env', '.env.local']) {
    if (!fs.existsSync(file)) continue
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, '')
    }
  }
  return values
}

function openBrowser(url) {
  const command =
    process.platform === 'win32'
      ? `start "" "${url}"`
      : process.platform === 'darwin'
        ? `open "${url}"`
        : `xdg-open "${url}"`
  exec(command, () => {})
}

const rl = createInterface({ input: stdin, output: stdout })
const env = readEnvFile()

const clientId =
  env.GOOGLE_CLIENT_ID || (await rl.question('Google OAuth Client ID: ')).trim()
const clientSecret =
  env.GOOGLE_CLIENT_SECRET || (await rl.question('Google OAuth Client Secret: ')).trim()

if (!clientId || !clientSecret) {
  console.error('\nBoth the client ID and the client secret are required.')
  process.exit(1)
}

const authUrl =
  'https://accounts.google.com/o/oauth2/v2/auth?' +
  new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent', // forces Google to issue a refresh token every time
  })

console.log('\nOpening Google in your browser.')
console.log('If it does not open, paste this address yourself:\n')
console.log(authUrl + '\n')

const code = await new Promise((resolve, reject) => {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`)
    if (url.pathname !== '/callback') {
      res.writeHead(404).end()
      return
    }

    const error = url.searchParams.get('error')
    const received = url.searchParams.get('code')

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(
      `<body style="font-family:system-ui;text-align:center;padding:4rem;background:#FFF8EC;color:#0E2A5C">
         <h1>${error ? 'Authorisation cancelled' : 'All done'}</h1>
         <p style="font-size:1.25rem">${
           error ? 'Nothing was changed.' : 'You can close this tab and go back to the terminal.'
         }</p>
       </body>`,
    )

    server.close()
    if (error) reject(new Error(error))
    else resolve(received)
  })

  server.listen(PORT, () => openBrowser(authUrl))
  setTimeout(() => {
    server.close()
    reject(new Error('Timed out after 5 minutes.'))
  }, 300_000)
})

const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT_URI,
    grant_type: 'authorization_code',
  }),
})

if (!tokenRes.ok) {
  console.error(`\nGoogle rejected the exchange (${tokenRes.status}):`)
  console.error(await tokenRes.text())
  process.exit(1)
}

const { refresh_token: refreshToken } = await tokenRes.json()

if (!refreshToken) {
  console.error(
    '\nGoogle did not return a refresh token. Remove this app at ' +
      'https://myaccount.google.com/permissions and run this again.',
  )
  process.exit(1)
}

console.log('\n' + '='.repeat(64))
console.log('Paste this line into your .env file:\n')
console.log(`GOOGLE_REFRESH_TOKEN=${refreshToken}`)
console.log('='.repeat(64) + '\n')

rl.close()
