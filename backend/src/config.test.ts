import { describe, expect, it } from 'vitest'
import { loadConfig } from './config.js'

const databaseUrl = 'postgres://beer:beer@localhost:5432/beer_league'
const valid = { DATABASE_URL: databaseUrl }

describe('loadConfig', () => {
  it('fills in defaults', () => {
    expect(loadConfig(valid)).toEqual({
      nodeEnv: 'development',
      port: 3000,
      host: '0.0.0.0',
      databaseUrl,
      migrationDatabaseUrl: databaseUrl,
      logLevel: 'info',
      allowedOrigins: ['http://localhost:3000', 'http://localhost:5173'],
      trustProxyHops: 0,
      authRateLimit: { max: 10, windowSeconds: 60 },
      photoStorageDir: './photo-data',
      photoMaxPixels: 100_000_000,
      uploadRateLimit: { max: 20, windowSeconds: 600 },
    })
  })

  it('reads every setting, turning numbers into numbers', () => {
    const config = loadConfig({
      ...valid,
      NODE_ENV: 'production',
      PORT: '8080',
      HOST: '127.0.0.1',
      LOG_LEVEL: 'debug',
      ALLOWED_ORIGINS: 'https://beerleague.example',
      TRUST_PROXY_HOPS: '1',
      AUTH_RATE_LIMIT_MAX: '5',
      AUTH_RATE_LIMIT_WINDOW_SECONDS: '120',
      PHOTO_STORAGE_DIR: '/var/data/photos',
      PHOTO_MAX_PIXELS: '50000000',
      MIGRATION_DATABASE_URL: 'postgres://direct.example/db',
      UPLOAD_RATE_LIMIT_MAX: '5',
      UPLOAD_RATE_LIMIT_WINDOW_SECONDS: '120',
    })
    expect(config).toEqual({
      nodeEnv: 'production',
      port: 8080,
      host: '127.0.0.1',
      databaseUrl,
      migrationDatabaseUrl: 'postgres://direct.example/db',
      logLevel: 'debug',
      allowedOrigins: ['https://beerleague.example'],
      trustProxyHops: 1,
      authRateLimit: { max: 5, windowSeconds: 120 },
      photoStorageDir: '/var/data/photos',
      photoMaxPixels: 50_000_000,
      uploadRateLimit: { max: 5, windowSeconds: 120 },
    })
  })

  it.each([
    ['no database url', {}],
    ['an empty database url', { DATABASE_URL: '' }],
    [
      'a url for a different kind of database',
      { DATABASE_URL: 'mysql://u:p@host/db' },
    ],
    ['a port of zero', { ...valid, PORT: '0' }],
    ['a port above 65535', { ...valid, PORT: '65536' }],
    ['a port that is not a number', { ...valid, PORT: 'abc' }],
    ['a fractional port', { ...valid, PORT: '80.5' }],
    ['an unknown environment name', { ...valid, NODE_ENV: 'staging' }],
    ['an unknown log level', { ...valid, LOG_LEVEL: 'loud' }],
  ])('rejects %s', (_name, env) => {
    expect(() => loadConfig(env)).toThrow('Invalid configuration')
  })

  it('names every problem at once', () => {
    expect(() =>
      loadConfig({ ...valid, PORT: 'abc', NODE_ENV: 'nope' }),
    ).toThrow(/PORT.*NODE_ENV|NODE_ENV.*PORT/)
  })

  it('never puts the database password in the error', () => {
    const attempt = () =>
      loadConfig({ DATABASE_URL: 'mysql://user:hunter2@host/db' })
    expect(attempt).toThrow('Invalid configuration')
    expect(attempt).not.toThrow('hunter2')
  })
})

describe('loadConfig: protections', () => {
  it('reads a list of allowed origins, ignoring spaces and empty entries', () => {
    const config = loadConfig({
      ...valid,
      ALLOWED_ORIGINS: ' https://a.example , https://b.example:8443,, ',
    })

    expect(config.allowedOrigins).toEqual([
      'https://a.example',
      'https://b.example:8443',
    ])
  })

  it('refuses to run in production without allowed origins', () => {
    expect(() => loadConfig({ ...valid, NODE_ENV: 'production' })).toThrow(
      'ALLOWED_ORIGINS',
    )
  })

  it.each([
    ['a bare host name', 'example.com'],
    ['an origin with a path', 'https://example.com/app'],
    ['an origin with a trailing slash', 'https://example.com/'],
    ['an origin in capital letters', 'HTTPS://EXAMPLE.COM'],
    ['another kind of address', 'ftp://example.com'],
    ['an empty list', ''],
    ['a list with one bad entry', 'https://ok.example,nope'],
  ])('rejects %s as the allowed origins', (_name, origins) => {
    expect(() => loadConfig({ ...valid, ALLOWED_ORIGINS: origins })).toThrow(
      'Invalid configuration',
    )
  })

  it.each([
    ['a negative number of proxies', { TRUST_PROXY_HOPS: '-1' }],
    ['more than five proxies', { TRUST_PROXY_HOPS: '6' }],
    ['a fractional number of proxies', { TRUST_PROXY_HOPS: '1.5' }],
    ['a rate limit of zero', { AUTH_RATE_LIMIT_MAX: '0' }],
    ['a rate limit that is not a number', { AUTH_RATE_LIMIT_MAX: 'lots' }],
    ['a window of zero seconds', { AUTH_RATE_LIMIT_WINDOW_SECONDS: '0' }],
    [
      'a window longer than an hour',
      { AUTH_RATE_LIMIT_WINDOW_SECONDS: '3601' },
    ],
  ])('rejects %s', (_name, extra) => {
    expect(() => loadConfig({ ...valid, ...extra })).toThrow(
      'Invalid configuration',
    )
  })
})
describe('loadConfig: uploads', () => {
  it('names every missing production setting at once', () => {
    expect(() => loadConfig({ ...valid, NODE_ENV: 'production' })).toThrow(
      /ALLOWED_ORIGINS.*PHOTO_STORAGE_DIR/,
    )
  })

  it('accepts production once both are given', () => {
    const config = loadConfig({
      ...valid,
      NODE_ENV: 'production',
      ALLOWED_ORIGINS: 'https://beerleague.example',
      PHOTO_STORAGE_DIR: '/var/data/photos',
    })

    expect(config.photoStorageDir).toBe('/var/data/photos')
  })

  it.each([
    ['an empty photo folder', { PHOTO_STORAGE_DIR: '' }],
    ['an upload limit of zero', { UPLOAD_RATE_LIMIT_MAX: '0' }],
    ['an upload limit that is not a number', { UPLOAD_RATE_LIMIT_MAX: 'lots' }],
    ['an upload limit above 1000', { UPLOAD_RATE_LIMIT_MAX: '1001' }],
    [
      'an upload window of zero seconds',
      { UPLOAD_RATE_LIMIT_WINDOW_SECONDS: '0' },
    ],
    [
      'an upload window longer than a day',
      { UPLOAD_RATE_LIMIT_WINDOW_SECONDS: '86401' },
    ],
  ])('rejects %s', (_name, extra) => {
    expect(() => loadConfig({ ...valid, ...extra })).toThrow(
      'Invalid configuration',
    )
  })
})
describe('loadConfig: database and photo limits', () => {
  it.each([
    ['an empty direct database address', { MIGRATION_DATABASE_URL: '' }],
    ['a pixel limit of zero', { PHOTO_MAX_PIXELS: '0' }],
    ['a pixel limit that is not a number', { PHOTO_MAX_PIXELS: 'many' }],
    [
      'a pixel limit above the built-in maximum',
      { PHOTO_MAX_PIXELS: '100000001' },
    ],
    ['a pixel limit too small for any photo', { PHOTO_MAX_PIXELS: '999999' }],
  ])('rejects %s', (_name, extra) => {
    expect(() => loadConfig({ ...valid, ...extra })).toThrow(
      'Invalid configuration',
    )
  })
})
