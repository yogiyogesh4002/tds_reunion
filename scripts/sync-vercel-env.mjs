#!/usr/bin/env node
/**
 * Copies the server-side values from .env into your Vercel project.
 *
 *   npx vercel login        (once)
 *   npx vercel link         (once, picks/creates the project)
 *   npm run vercel-env
 *
 * Re-run it any time you change a value in .env — for example after choosing
 * a stronger ADMIN_PASSWORD. It overwrites what is already there.
 *
 * Nothing is printed except the variable names, so a long refresh token never
 * ends up in your terminal scrollback.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

/** Only these reach Vercel. Anything else in .env stays on your machine. */
const KEYS = [
  'DRIVE_FOLDER_ID',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REFRESH_TOKEN',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD',
  'SESSION_SECRET',
]

const TARGETS = ['production', 'preview', 'development']

if (!fs.existsSync('.env')) {
  console.error('No .env file found. Copy .env.example to .env and fill it in first.')
  process.exit(1)
}

const env = {}
for (const line of fs.readFileSync('.env', 'utf8').split('\n')) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, '')
}

const missing = KEYS.filter((key) => !env[key])
if (missing.length > 0) {
  console.error(`These are still empty in .env:\n  ${missing.join('\n  ')}`)
  process.exit(1)
}

function vercel(args, input) {
  return execFileSync('npx', ['--yes', 'vercel@latest', ...args], {
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  })
}

console.log('Sending to Vercel:\n')

for (const key of KEYS) {
  for (const target of TARGETS) {
    // Remove first so the add cannot fail on an existing value.
    try {
      vercel(['env', 'rm', key, target, '--yes'])
    } catch {
      /* not there yet — fine */
    }
    try {
      vercel(['env', 'add', key, target], env[key])
    } catch (error) {
      console.error(`  ${key} (${target}) FAILED`)
      console.error(String(error.stderr ?? error.message).trim().split('\n').slice(-3).join('\n'))
      process.exit(1)
    }
  }
  console.log(`  ${key} -> production, preview, development`)
}

console.log('\nDone. Now deploy:  npx vercel --prod')
