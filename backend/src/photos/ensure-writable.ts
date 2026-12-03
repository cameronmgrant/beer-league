import { randomBytes } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Called once at startup, so a disk that cannot be written to stops the deploy with a clear message
// instead of failing on the first photo a friend uploads.
export async function ensureWritableDir(dir: string): Promise<void> {
  try {
    await mkdir(dir, { recursive: true })
    const probe = path.join(
      dir,
      `.write-test-${randomBytes(4).toString('hex')}`,
    )
    await writeFile(probe, 'ok')
    await rm(probe)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`The photo folder "${dir}" is not writable: ${reason}`, {
      cause: error,
    })
  }
}
