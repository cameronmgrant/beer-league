import { chmod, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ensureWritableDir } from './ensure-writable.js'

let root: string

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'beer-writable-'))
})

afterEach(async () => {
  await chmod(root, 0o700)
  await rm(root, { recursive: true, force: true })
})

const isRoot = process.getuid?.() === 0

describe('ensureWritableDir', () => {
  it('creates a missing folder, parents included, and leaves nothing behind', async () => {
    const dir = path.join(root, 'a', 'b', 'photos')

    await ensureWritableDir(dir)

    expect(await readdir(dir)).toEqual([])
  })

  it('accepts a folder that already holds files, without touching them', async () => {
    await writeFile(path.join(root, 'keep.jpg'), 'x')

    await ensureWritableDir(root)

    expect(await readdir(root)).toEqual(['keep.jpg'])
  })

  it.skipIf(isRoot)(
    'refuses a folder it cannot write to, and names it',
    async () => {
      await chmod(root, 0o500)

      await expect(ensureWritableDir(root)).rejects.toThrow(
        `The photo folder "${root}" is not writable`,
      )
    },
  )

  it('refuses a path that is a file', async () => {
    const file = path.join(root, 'not-a-folder')
    await writeFile(file, 'x')

    await expect(ensureWritableDir(file)).rejects.toThrow('is not writable')
  })
})
