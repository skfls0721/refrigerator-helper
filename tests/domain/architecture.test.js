import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? sourceFiles(path) : /\.(js|vue)$/.test(entry.name) ? [path] : []
  }))
  return nested.flat()
}

describe('Firebase 접근 경계', () => {
  it('화면·서비스 계층은 Firebase SDK를 직접 가져오지 않는다', async () => {
    const roots = ['src/components', 'src/views', 'src/services']
    const files = (await Promise.all(roots.map(sourceFiles))).flat()
    const violations = []
    for (const file of files) {
      const source = await readFile(file, 'utf8')
      if (/from\s+['"]firebase\//.test(source) || /from\s+['"][^'"]*\/firebase['"]/.test(source)) violations.push(file)
    }
    expect(violations).toEqual([])
  })
})
