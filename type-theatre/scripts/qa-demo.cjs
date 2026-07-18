const { mkdirSync } = require('node:fs')
const { join } = require('node:path')
const { spawn, spawnSync } = require('node:child_process')
const { chromium } = require('playwright')

const projectRoot = join(__dirname, '..')
const artifactsDir = join(projectRoot, 'qa-artifacts')
const port = Number(process.env.TYPE_THEATRE_QA_PORT ?? 5174)
const url = `http://127.0.0.1:${port}`

mkdirSync(artifactsDir, { recursive: true })

async function waitForServer() {
  const startedAt = Date.now()
  let lastError = null

  while (Date.now() - startedAt < 30000) {
    try {
      const response = await fetch(url)
      if (response.ok) {
        return
      }
    } catch (error) {
      lastError = error
    }

    await new Promise((resolve) => setTimeout(resolve, 250))
  }

  throw lastError ?? new Error('Timed out waiting for Vite dev server')
}

function startServer() {
  const command =
    process.platform === 'win32'
      ? `npm.cmd run dev -- --host 127.0.0.1 --port ${port} --strictPort`
      : `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`

  return spawn(command, {
    cwd: projectRoot,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
}

async function run() {
  const server = startServer()
  let serverOutput = ''

  server.stdout.on('data', (chunk) => {
    serverOutput += chunk.toString()
  })
  server.stderr.on('data', (chunk) => {
    serverOutput += chunk.toString()
  })

  try {
    await waitForServer()

    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } })
    const page = await context.newPage()

    await page.goto(url)
    await page.getByRole('heading', { name: 'Type Theatre' }).waitFor()
    await page.getByRole('button', { name: /Garage Wake-Up/ }).waitFor()
    await page.screenshot({
      path: join(artifactsDir, 'desktop-start.png'),
      fullPage: true,
    })

    for (const prompt of ['dad', 'lad', 'fall', 'ask']) {
      await page.getByRole('button', { name: /Missile Launcher/ }).click()
      await page.locator('.battle-stage').focus()
      await page.keyboard.type(prompt, { delay: 20 })
      await page.waitForTimeout(120)
    }

    await page.getByText('1 / 3').waitFor()
    await page.getByRole('button', { name: /Split-Hand Drill/ }).waitFor()
    await page.screenshot({
      path: join(artifactsDir, 'desktop-after-clear.png'),
      fullPage: true,
    })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({
      path: join(artifactsDir, 'mobile-after-clear.png'),
      fullPage: true,
    })

    await page.setViewportSize({ width: 1440, height: 950 })
    await page.getByRole('button', { name: /Reset Progress/ }).click()
    await page.getByText('0 / 3').waitFor()
    await page.getByRole('button', { name: /Missile Launcher/ }).click()
    await page.locator('.battle-stage').focus()
    await page.keyboard.type('dad', { delay: 20 })
    await page.getByText(/Missile Launcher launches/).waitFor()

    await browser.close()

    console.log('QA smoke passed')
    console.log(`Screenshots: ${artifactsDir}`)
  } catch (error) {
    console.error(serverOutput)
    throw error
  } finally {
    if (process.platform === 'win32' && server.pid) {
      spawnSync('taskkill', ['/pid', String(server.pid), '/t', '/f'], {
        stdio: 'ignore',
        windowsHide: true,
      })
    } else {
      server.kill()
    }
  }
}

run()
  .then(() => {
    process.exit(0)
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
