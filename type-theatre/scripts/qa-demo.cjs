const { mkdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { spawn, spawnSync } = require('node:child_process')
const { chromium } = require('playwright')

const projectRoot = join(__dirname, '..')
const artifactsDir = join(projectRoot, 'qa-artifacts')
const port = Number(process.env.TYPE_THEATRE_QA_PORT ?? 5174)
const url = `http://127.0.0.1:${port}`
const contentPath = join(projectRoot, 'public', 'content', 'type-theatre-demo.json')

mkdirSync(artifactsDir, { recursive: true })

function validateContent() {
  const content = JSON.parse(readFileSync(contentPath, 'utf8'))

  for (const encounter of content.encounters) {
    const allowedCharacters = new Set(Array.from(encounter.allowedCharacters))

    for (const action of encounter.actions) {
      for (const prompt of action.prompts) {
        const invalidCharacters = Array.from(prompt).filter(
          (character) => !allowedCharacters.has(character),
        )

        if (invalidCharacters.length > 0) {
          throw new Error(
            `${encounter.id}/${action.id} uses invalid characters in "${prompt}": ${[
              ...new Set(invalidCharacters),
            ].join(', ')}`,
          )
        }
      }
    }
  }
}

async function completeEncounter(page, expectedTitle, actionName = 'Missile Launcher') {
  for (let actionCount = 0; actionCount < 12; actionCount += 1) {
    if (await page.getByTestId('completion-card').isVisible().catch(() => false)) {
      return
    }

    await page.getByRole('button', { name: new RegExp(actionName) }).click()
    const promptLabel = await page.locator('.prompt-line').getAttribute('aria-label')

    if (!promptLabel?.startsWith('Type ')) {
      throw new Error(`No prompt loaded while completing ${expectedTitle}`)
    }

    await assertKeyboardGuide(page, promptLabel.slice(5, 6))
    await page.locator('.battle-stage').focus()
    await page.keyboard.type(promptLabel.slice(5), { delay: 45 })
    await page.waitForTimeout(120)
  }

  throw new Error(`${expectedTitle} did not complete within 12 actions`)
}

async function assertKeyboardGuide(page, expectedKey = null) {
  const keyboard = page.locator('.keyboard-guide')
  await keyboard.waitFor()

  const activeKeys = page.locator('.keyboard-key.is-active')
  const activeKeyCount = await activeKeys.count()

  if (expectedKey === null) {
    if (activeKeyCount !== 0) {
      throw new Error(`Keyboard guide highlighted ${activeKeyCount} keys while idle`)
    }
    return
  }

  if (activeKeyCount !== 1) {
    throw new Error(`Keyboard guide highlighted ${activeKeyCount} keys instead of one`)
  }

  const renderedKey = await activeKeys.getAttribute('data-key')
  const normalizedExpectedKey = expectedKey === ' ' ? 'space' : expectedKey.toLowerCase()

  if (renderedKey !== normalizedExpectedKey) {
    throw new Error(
      `Keyboard guide highlighted ${renderedKey} instead of ${normalizedExpectedKey}`,
    )
  }
}

async function assertBattleStickers(page, playerPath, enemyPath) {
  const playerImage = page.locator('.player-actor img')
  const enemyImage = page.locator('.opponent-actor img')

  await playerImage.waitFor()
  await enemyImage.waitFor()
  await page.waitForFunction(
    () => {
      const player = document.querySelector('.player-actor img')
      const enemy = document.querySelector('.opponent-actor img')
      return (
        player instanceof HTMLImageElement &&
        player.complete &&
        player.naturalWidth > 0 &&
        enemy instanceof HTMLImageElement &&
        enemy.complete &&
        enemy.naturalWidth > 0
      )
    },
    null,
    { timeout: 5000 },
  )

  const playerState = await playerImage.evaluate((image) => ({
    complete: image.complete,
    naturalWidth: image.naturalWidth,
    src: image.getAttribute('src'),
  }))
  const enemyState = await enemyImage.evaluate((image) => ({
    complete: image.complete,
    naturalWidth: image.naturalWidth,
    src: image.getAttribute('src'),
  }))

  if (
    !playerState.complete ||
    playerState.naturalWidth === 0 ||
    playerState.src !== playerPath
  ) {
    throw new Error(`Player sticker did not load: ${JSON.stringify(playerState)}`)
  }

  if (
    !enemyState.complete ||
    enemyState.naturalWidth === 0 ||
    enemyState.src !== enemyPath
  ) {
    throw new Error(`Enemy sticker did not load: ${JSON.stringify(enemyState)}`)
  }
}

async function assertFitsViewport(page, label) {
  const dimensions = await page.evaluate(() => ({
    innerHeight: window.innerHeight,
    scrollHeight: document.documentElement.scrollHeight,
  }))

  if (dimensions.scrollHeight > dimensions.innerHeight + 1) {
    throw new Error(
      `${label} exceeds the viewport: ${dimensions.scrollHeight}px > ${dimensions.innerHeight}px`,
    )
  }
}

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
  validateContent()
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
    await assertKeyboardGuide(page)
    await assertBattleStickers(
      page,
      '/art/stickers/tt-01.png',
      '/art/stickers/rusty-rover.png',
    )
    await page.setViewportSize({ width: 1280, height: 720 })
    await assertFitsViewport(page, 'Mech start screen')
    await page.setViewportSize({ width: 1440, height: 950 })
    await page.screenshot({
      path: join(artifactsDir, 'desktop-start.png'),
      fullPage: true,
    })

    await completeEncounter(page, 'Garage Wake-Up')
    const garageCompletionHeading = page.getByRole('heading', {
      name: 'Garage Wake-Up cleared!',
    })
    await garageCompletionHeading.waitFor()
    await page.waitForTimeout(50)
    if (!(await garageCompletionHeading.evaluate((element) => element === document.activeElement))) {
      throw new Error('Completion heading did not receive focus')
    }
    await page.getByText('1 / 3').waitFor()
    await page.getByTestId('next-encounter').click()
    await page.getByRole('heading', { name: 'Split-Hand Drill' }).waitFor()
    await assertBattleStickers(
      page,
      '/art/stickers/tt-01.png',
      '/art/stickers/twin-gate-sentries.png',
    )

    await completeEncounter(page, 'Split-Hand Drill')
    await page.getByRole('heading', { name: 'Split-Hand Drill cleared!' }).waitFor()
    await page.getByText('2 / 3').waitFor()
    await page.getByTestId('next-encounter').click()
    await page.getByRole('heading', { name: 'First Field Test' }).waitFor()
    await assertBattleStickers(
      page,
      '/art/stickers/tt-01.png',
      '/art/stickers/practice-yard-titan.png',
    )

    await completeEncounter(page, 'First Field Test')
    await page.getByRole('heading', { name: 'Act I Complete!' }).waitFor()
    await page.getByText('3 / 3').waitFor()
    await page.setViewportSize({ width: 1280, height: 720 })
    await assertFitsViewport(page, 'Mech completion screen')
    await page.screenshot({
      path: join(artifactsDir, 'desktop-compact-mech-after-clear.png'),
      fullPage: false,
    })
    await page.setViewportSize({ width: 1440, height: 950 })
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
    await page.reload()
    await page.getByRole('heading', { name: 'Act I Complete!' }).waitFor()
    await page.getByText('3 / 3').waitFor()

    await page.getByRole('button', { name: /Reset Progress/ }).click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await page.getByText('3 / 3').waitFor()

    await page.getByRole('button', { name: /Ballet Theater/ }).click()
    await page.getByText('0 / 3').waitFor()
    await page.getByRole('heading', { name: 'Barre Warm-Up' }).waitFor()
    await assertBattleStickers(
      page,
      '/art/stickers/ballet/ballerina-lila.png',
      '/art/stickers/ballet/maestro-tempo.png',
    )
    await page.setViewportSize({ width: 1280, height: 720 })
    await assertFitsViewport(page, 'Ballet start screen')
    await page.setViewportSize({ width: 1440, height: 950 })
    await page.screenshot({
      path: join(artifactsDir, 'desktop-ballet-start.png'),
      fullPage: true,
    })

    await page.getByRole('button', { name: /Grand Jeté/ }).click()
    await page.locator('.battle-stage').focus()
    const hasArenaFocus = await page.locator('.battle-stage').evaluate(
      (element) => element === document.activeElement,
    )
    if (!hasArenaFocus) {
      throw new Error('Typing arena did not receive keyboard focus')
    }
    await page.keyboard.type('x')
    await page.getByText(/Mistakes are correctable/).waitFor()
    await page.locator('.metrics-grid').getByText('1', { exact: true }).waitFor()
    const wobbleAnimation = await page
      .locator('.theme-ballet.stage-mistake .player-actor')
      .evaluate((element) => getComputedStyle(element).animationName)
    if (wobbleAnimation !== 'ballerina-wobble') {
      throw new Error(`Ballet mistake did not wobble Lila: ${wobbleAnimation}`)
    }
    const resetPromptLabel = await page.locator('.prompt-line').getAttribute('aria-label')
    if (!resetPromptLabel?.startsWith('Type ')) {
      throw new Error('No prompt remained after a correctable mistake')
    }
    await page.keyboard.type(resetPromptLabel.slice(5), { delay: 45 })
    await page.getByText(/Grand Jeté leaps/).waitFor()

    await completeEncounter(page, 'Barre Warm-Up', 'Grand Jeté')
    await page.getByRole('heading', { name: 'Barre Warm-Up cleared!' }).waitFor()
    await page.getByText('1 / 3').waitFor()
    await page.getByTestId('next-encounter').click()
    await page.getByRole('heading', { name: 'Center Stage Combination' }).waitFor()
    await assertBattleStickers(
      page,
      '/art/stickers/ballet/ballerina-lila.png',
      '/art/stickers/ballet/spotlight-coach.png',
    )

    await completeEncounter(page, 'Center Stage Combination', 'Grand Jeté')
    await page
      .getByRole('heading', { name: 'Center Stage Combination cleared!' })
      .waitFor()
    await page.getByText('2 / 3').waitFor()
    await page.getByTestId('next-encounter').click()
    await page.getByRole('heading', { name: 'Final Audition' }).waitFor()
    await assertBattleStickers(
      page,
      '/art/stickers/ballet/ballerina-lila.png',
      '/art/stickers/ballet/casting-panel.png',
    )

    await completeEncounter(page, 'Final Audition', 'Grand Jeté')
    await page.getByRole('heading', { name: 'Audition Complete!' }).waitFor()
    await page.getByText('3 / 3').waitFor()
    await page.setViewportSize({ width: 1280, height: 720 })
    await assertFitsViewport(page, 'Ballet completion screen')
    await page.screenshot({
      path: join(artifactsDir, 'desktop-compact-ballet-after-clear.png'),
      fullPage: false,
    })
    await page.setViewportSize({ width: 1440, height: 950 })
    await page.screenshot({
      path: join(artifactsDir, 'desktop-ballet-after-clear.png'),
      fullPage: true,
    })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({
      path: join(artifactsDir, 'mobile-ballet-after-clear.png'),
      fullPage: true,
    })
    await page.setViewportSize({ width: 1440, height: 950 })
    await page.reload()
    await page.getByRole('heading', { name: 'Audition Complete!' }).waitFor()
    await page.getByText('3 / 3').waitFor()

    await page.getByRole('button', { name: /Mech Arena/ }).click()
    await page.getByRole('heading', { name: 'Act I Complete!' }).waitFor()
    await page.getByText('3 / 3').waitFor()

    await page.getByRole('button', { name: /Reset Progress/ }).click()
    await page.getByRole('button', { name: 'Yes, reset everything' }).click()
    await page.getByText('0 / 3').waitFor()
    await page.getByRole('button', { name: /Ballet Theater/ }).click()
    await page.getByText('0 / 3').waitFor()

    await page.emulateMedia({ reducedMotion: 'reduce' })
    const reducedMotionDuration = await page
      .locator('.stage-actor.has-sticker')
      .first()
      .evaluate((element) => getComputedStyle(element).animationDuration)
    if (Number.parseFloat(reducedMotionDuration) > 0.001) {
      throw new Error(`Reduced-motion animation remained active: ${reducedMotionDuration}`)
    }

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
