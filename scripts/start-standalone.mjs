#!/usr/bin/env node
/**
 * Runs the production standalone build the same way the Docker image does:
 * copy `.next/static` (and `public`, if present) next to `.next/standalone/server.js`
 * and start that server.
 */
import { spawn } from 'node:child_process'
import { cpSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const standaloneDir = path.join(root, '.next', 'standalone')
const serverFile = path.join(standaloneDir, 'server.js')

if (!existsSync(serverFile)) {
  console.error('Standalone build not found. Run "npm run build" first.')
  process.exit(1)
}

const staticSource = path.join(root, '.next', 'static')
if (existsSync(staticSource)) {
  cpSync(staticSource, path.join(standaloneDir, '.next', 'static'), { recursive: true })
}

const publicSource = path.join(root, 'public')
if (existsSync(publicSource)) {
  cpSync(publicSource, path.join(standaloneDir, 'public'), { recursive: true })
}

const child = spawn(process.execPath, [serverFile], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: process.env.PORT ?? '3000',
    HOSTNAME: process.env.HOSTNAME ?? '0.0.0.0',
  },
})

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  process.exit(code ?? 0)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal))
}
