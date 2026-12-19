#!/usr/bin/env node
// Проверка собранного frontend: нет секретов и адресов разработки.
// Использование:  node scripts/check-dist.mjs frontend/dist [--api https://backend.example]
// Для локальной сборки с .env.local (localhost:3000) проверка адресов разработки
// ЗАКОННО падает: именно так видно, что сборка не годится для публикации.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { findBundleProblems } from './bundle-checks.mjs'

const args = process.argv.slice(2)
const apiIndex = args.indexOf('--api')
const apiUrl = apiIndex >= 0 ? args[apiIndex + 1] : undefined
const apiValueIndex = apiIndex >= 0 ? apiIndex + 1 : -1
const dir = args.find((arg, i) => !arg.startsWith('--') && i !== apiValueIndex)

if (!dir) {
  console.error('Использование: node scripts/check-dist.mjs <папка dist> [--api <URL>]')
  process.exit(2)
}

function walk(root) {
  return readdirSync(root).flatMap((entry) => {
    const path = join(root, entry)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

const files = walk(dir)
  .filter((path) => /\.(js|css|html|map)$/.test(path))
  .map((path) => ({ name: path, text: readFileSync(path, 'utf8') }))

if (files.length === 0) {
  console.error(`В ${dir} нет файлов сборки. Сначала выполните npm run build.`)
  process.exit(2)
}

const problems = findBundleProblems(files, { apiUrl })
if (problems.length > 0) {
  console.error(`✗ Сборка не готова к публикации (${problems.length}):`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}
console.log(`✓ ${files.length} файлов проверено: секретов и адресов разработки нет${apiUrl ? `, адрес API ${apiUrl} на месте` : ''}`)
