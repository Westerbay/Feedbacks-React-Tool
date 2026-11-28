import { spawn, spawnSync } from 'node:child_process'
import { cp, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const local = createRequire(import.meta.url)
const { values } = parseArgs({ options: { react: { type: 'string' }, demo: { type: 'boolean' } } })
const versions = values.react ? [values.react] : values.demo ? ['19'] : ['18', '19']
if (versions.some((version) => !['18', '19'].includes(version))) {
  throw new Error('--react takes 18 or 19')
}

function run(command, args, cwd, env = process.env) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', env })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${args.join(' ')} failed (${result.status ?? result.signal})`)
}

function npm(args, cwd) {
  // npm supplies its CLI path on every platform when invoked via npm run.
  if (process.env.npm_execpath) run(process.execPath, [process.env.npm_execpath, ...args], cwd)
  else run('npm', args, cwd)
}

async function testConsumer(workspace, archive, major) {
  const site = join(workspace, `react-${major}`)
  await cp(join(root, 'tests/consumer/app'), site, { recursive: true })
  const react = major === '18' ? '18.3.1' : local('react/package.json').version
  const manifest = {
    name: 'feedback-consumer',
    private: true,
    type: 'module',
    scripts: { build: 'tsc --noEmit && vite build' },
    dependencies: { '@westerbay/react-feedback': pathToFileURL(archive).href, react, 'react-dom': react },
    devDependencies: {
      '@types/react': `^${major}`,
      '@types/react-dom': `^${major}`,
      typescript: local('typescript/package.json').version,
      vite: local('vite/package.json').version,
    },
  }
  await writeFile(join(site, 'package.json'), JSON.stringify(manifest, null, 2))
  npm(['install', '--include=dev', '--no-audit', '--no-fund', '--package-lock=false'], site)
  npm(['run', 'build'], site)

  const consumer = createRequire(join(site, 'package.json'))
  const { preview } = await import(pathToFileURL(consumer.resolve('vite')).href)
  const server = await preview({ root: site, preview: { host: '127.0.0.1', port: 0 } })
  const address = server.httpServer.address()
  if (!address || typeof address === 'string') throw new Error('Missing preview port')
  const url = `http://127.0.0.1:${address.port}`
  try {
    console.log(`React ${react} · ${url}`)
    if (values.demo) {
      await Promise.race([once(process, 'SIGINT'), once(process, 'SIGTERM')])
    } else {
      // The parent must keep serving Vite while Playwright drives the app.
      const child = spawn(process.execPath, [local.resolve('@playwright/test/cli'), 'test'], {
        cwd: root, stdio: 'inherit', env: { ...process.env, FEEDBACK_DEMO_URL: url },
      })
      const [code, signal] = await once(child, 'exit')
      if (code !== 0) throw new Error(`Playwright failed on React ${react} (${code ?? signal})`)
    }
  } finally {
    await server.close()
  }
}

const workspace = await mkdtemp(join(tmpdir(), 'react-feedback-consumer-'))
try {
  npm(['pack', '--pack-destination', workspace], root)
  const archives = (await readdir(workspace)).filter((file) => file.endsWith('.tgz'))
  if (archives.length !== 1) throw new Error('Expected one npm package archive')
  for (const major of versions) await testConsumer(workspace, join(workspace, archives[0]), major)
} finally {
  await rm(workspace, { recursive: true, force: true })
}
