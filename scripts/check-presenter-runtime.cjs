const { readdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')

// Workspace packages export raw TS; packaged Node must not try to import them.
const root = join(__dirname, '../apps/slides/out')
const failures = []
for (const part of ['main', 'preload']) {
  for (const entry of readdirSync(join(root, part), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue
    const file = join(entry.parentPath, entry.name)
    const source = readFileSync(file, 'utf8')
    const imports = source.matchAll(
      /\b(?:from\s*|import\s*\(?\s*|require\s*\(\s*)["'](@genoffice\/[^"']+)["']/g,
    )
    for (const match of imports) failures.push(`${part}/${entry.name}: ${match[1]}`)
  }
}
if (failures.length) {
  process.stderr.write(
    'Unbundled raw-TypeScript workspaces in custom runtime:\n' + failures.join('\n') + '\n',
  )
  process.exitCode = 1
} else {
  process.stdout.write('Presenter main/preload workspace bundling: PASS\n')
}
