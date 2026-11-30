import { DurableObject } from 'cloudflare:workers'
import { ASK } from './config'

export type LimitReason = 'rate' | 'daily' | 'global'
export type LimitCheck = { ok: true } | { ok: false, reason: LimitReason }

const MINUTE = 60_000
const DAY = 86_400_000

function dayOf(time: number): string {
  return new Date(time).toISOString().slice(0, 10)
}

/**
 * Counts questions per visitor and in total, in its SQLite storage. Visitors are a hash of
 * their IP with a random salt that is deleted the next day; IPs are never stored.
 */
export class AskLimiter extends DurableObject<Env> {
  private readonly sql: SqlStorage

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS counters (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL)')
  }

  /** Whether `ip` may ask now. Counts the attempt against the per-minute limit. */
  async check(ip: string): Promise<LimitCheck> {
    const now = Date.now()
    const day = dayOf(now)
    const visitor = await this.visitor(ip, day)

    if (this.count(`global:${day}`) >= ASK.questionsPerDayGlobal) {
      return { ok: false, reason: 'global' }
    }
    if (this.count(`day:${day}:${visitor}`) >= ASK.questionsPerDay) {
      return { ok: false, reason: 'daily' }
    }
    const minute = `minute:${visitor}:${Math.floor(now / MINUTE)}`
    if (this.count(minute) >= ASK.questionsPerMinute) {
      return { ok: false, reason: 'rate' }
    }
    this.increment(minute, now + MINUTE)
    return { ok: true }
  }

  /** Counts an answered question. Failed requests are never recorded. */
  async record(ip: string): Promise<{ remainingToday: number }> {
    const now = Date.now()
    const day = dayOf(now)
    const visitor = await this.visitor(ip, day)
    const endOfDay = (Math.floor(now / DAY) + 1) * DAY

    this.increment(`global:${day}`, endOfDay)
    const used = this.increment(`day:${day}:${visitor}`, endOfDay)
    this.sql.exec('DELETE FROM counters WHERE expires < ?', now)
    this.sql.exec('DELETE FROM salts WHERE day < ?', day)
    return {
      remainingToday: Math.max(0, ASK.questionsPerDay - used),
    }
  }

  private async visitor(ip: string, day: string): Promise<string> {
    // Read or create the salt before any await, so two requests can't both create it.
    this.sql.exec('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)', day, crypto.randomUUID())
    const { salt } = this.sql.exec<{ salt: string }>('SELECT salt FROM salts WHERE day = ?', day).one()
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`))
    return [
      ...new Uint8Array(digest).slice(0, 16),
    ].map(byte => byte.toString(16).padStart(2, '0')).join('')
  }

  private count(key: string): number {
    return this.sql.exec<{ count: number }>('SELECT count FROM counters WHERE key = ?', key).toArray()[0]?.count ?? 0
  }

  private increment(key: string, expires: number): number {
    return this.sql.exec<{ count: number }>(
      'INSERT INTO counters (key, count, expires) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count',
      key,
      expires,
    ).one().count
  }
}
