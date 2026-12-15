// Veröffentlicht den gebauten Installer als GitHub-Release (Quelle der Auto-Updates).
// Ablauf: Version in package.json erhöhen → npm run dist → npm run release -- "Was ist neu"
// Der GitHub-Zugang kommt aus dem Git Credential Manager (git credential fill).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const OWNER = 'Codied0'
const REPO = 'game-launcher'

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const version = pkg.version
const tag = `v${version}`
const notes = process.argv.slice(2).join(' ').trim() || `Version ${version}`

const dist = path.resolve('dist')
const exe = `GameLauncher-Setup-${version}.exe`
const files = [exe, `${exe}.blockmap`, 'latest.yml']
for (const f of files) {
  if (!fs.existsSync(path.join(dist, f))) {
    console.error(`Fehlt: dist/${f} – zuerst "npm run dist" ausführen.`)
    process.exit(1)
  }
}
const latest = fs.readFileSync(path.join(dist, 'latest.yml'), 'utf8')
if (!latest.includes(`version: ${version}`)) {
  console.error('dist/latest.yml passt nicht zur Version in package.json – neu bauen.')
  process.exit(1)
}

const cred = execFileSync('git', ['credential', 'fill'], {
  input: 'protocol=https\nhost=github.com\n\n',
  env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
}).toString()
const token = /^password=(.*)$/m.exec(cred)?.[1]
if (!token) {
  console.error('Kein GitHub-Zugang gefunden (git credential fill).')
  process.exit(1)
}
const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }

const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/releases`, {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tag_name: tag,
    target_commitish: 'main',
    name: `Game Launcher ${version}`,
    body:
      `${notes}\n\n**Installation:** \`${exe}\` herunterladen und ausführen. ` +
      'Bereits installierte Versionen ab 0.2.0 aktualisieren sich automatisch.\n\n' +
      'Windows SmartScreen kann warnen, weil der Installer nicht signiert ist: *Weitere Informationen → Trotzdem ausführen*.'
  })
})
const release = await res.json()
if (!res.ok) {
  console.error('Release konnte nicht erstellt werden:', release.message ?? res.status)
  process.exit(1)
}
console.log(`Release ${tag} erstellt`)

for (const f of files) {
  const data = fs.readFileSync(path.join(dist, f))
  const up = await fetch(`https://uploads.github.com/repos/${OWNER}/${REPO}/releases/${release.id}/assets?name=${encodeURIComponent(f)}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/octet-stream' },
    body: data
  })
  if (!up.ok) {
    console.error(`Hochladen von ${f} fehlgeschlagen:`, (await up.json()).message ?? up.status)
    process.exit(1)
  }
  console.log(`  ✓ ${f} (${(data.length / 1024 / 1024).toFixed(1)} MB)`)
}
console.log(release.html_url)
