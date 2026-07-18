const { spawn } = require('node:child_process')

const port = Number(process.env.TYPE_THEATRE_DEV_PORT ?? 5176)
const url = `http://127.0.0.1:${port}`
const command =
  process.platform === 'win32'
    ? `start "Type Theatre" /min npm.cmd run dev -- --host 127.0.0.1 --port ${port} --strictPort`
    : `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort > /tmp/type-theatre-vite.log 2>&1 &`

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForServer() {
  const startedAt = Date.now()

  while (Date.now() - startedAt < 15000) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        return
      }
    } catch {
      await delay(250)
    }
  }

  throw new Error(`Timed out waiting for ${url}`)
}

async function run() {
  const launcher = spawn(command, {
    cwd: process.cwd(),
    shell: true,
    stdio: 'ignore',
    windowsHide: true,
  })

  launcher.unref()
  await delay(1000)
  await waitForServer()
  console.log(`Type Theatre is running at ${url}`)
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})
