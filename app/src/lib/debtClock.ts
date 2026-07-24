/** Treasury Debt-to-the-Penny helpers for the Egg Debt Clock. */

const TREASURY_URL =
  'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page[size]=30'

/** Mid-2026 ballpark if Treasury is unreachable */
export const FALLBACK_DEBT = 39_400_000_000_000

/** JEC past-year average (~$89k/sec) used when rate cannot be computed */
export const FALLBACK_DOLLARS_PER_SECOND = 89_208

export interface DebtSnapshot {
  baseDebt: number
  /** ms since epoch — end of record_date (UTC) */
  baseTimestamp: number
  recordDate: string
  dollarsPerSecond: number
  rateFromApi: boolean
  usedFallback: boolean
}

interface TreasuryRow {
  record_date: string
  tot_pub_debt_out_amt: string
}

/** Treat Treasury record_date as end-of-day UTC for that calendar day. */
export function recordDateToTimestamp(recordDate: string): number {
  // record_date is YYYY-MM-DD
  const [y, m, d] = recordDate.split('-').map(Number)
  return Date.UTC(y, m - 1, d, 23, 59, 59, 999)
}

function pickOlderRow(rows: TreasuryRow[], latest: TreasuryRow): TreasuryRow | null {
  const latestAmt = Number(latest.tot_pub_debt_out_amt)
  const latestTs = recordDateToTimestamp(latest.record_date)

  // Prefer a row ~7–30 days older with a different amount
  for (const row of rows.slice(1)) {
    const amt = Number(row.tot_pub_debt_out_amt)
    const ts = recordDateToTimestamp(row.record_date)
    const days = (latestTs - ts) / (86_400_000)
    if (days < 3) continue
    if (!Number.isFinite(amt) || amt === latestAmt) continue
    if (days > 45) continue
    return row
  }

  // Fallback: first older row with a different amount
  for (const row of rows.slice(1)) {
    const amt = Number(row.tot_pub_debt_out_amt)
    if (Number.isFinite(amt) && amt !== latestAmt) return row
  }

  return null
}

export function computeDebtNow(
  snap: DebtSnapshot,
  nowMs: number = Date.now(),
): number {
  const elapsedSec = Math.max(0, (nowMs - snap.baseTimestamp) / 1000)
  return snap.baseDebt + snap.dollarsPerSecond * elapsedSec
}

export async function fetchDebtSnapshot(): Promise<DebtSnapshot> {
  try {
    const res = await fetch(TREASURY_URL)
    if (!res.ok) throw new Error(`Treasury HTTP ${res.status}`)
    const json = await res.json()
    const rows = (json?.data ?? []) as TreasuryRow[]
    if (!rows.length || !rows[0]?.tot_pub_debt_out_amt) {
      throw new Error('Empty Treasury payload')
    }

    const latest = rows[0]
    const baseDebt = Number(latest.tot_pub_debt_out_amt)
    if (!Number.isFinite(baseDebt) || baseDebt <= 0) {
      throw new Error('Invalid debt amount')
    }

    const baseTimestamp = recordDateToTimestamp(latest.record_date)
    const older = pickOlderRow(rows, latest)

    let dollarsPerSecond = FALLBACK_DOLLARS_PER_SECOND
    let rateFromApi = false

    if (older) {
      const olderDebt = Number(older.tot_pub_debt_out_amt)
      const olderTs = recordDateToTimestamp(older.record_date)
      const seconds = (baseTimestamp - olderTs) / 1000
      if (seconds > 0 && Number.isFinite(olderDebt)) {
        const rate = (baseDebt - olderDebt) / seconds
        if (Number.isFinite(rate) && rate > 0) {
          dollarsPerSecond = rate
          rateFromApi = true
        }
      }
    }

    return {
      baseDebt,
      baseTimestamp,
      recordDate: latest.record_date,
      dollarsPerSecond,
      rateFromApi,
      usedFallback: false,
    }
  } catch {
    return {
      baseDebt: FALLBACK_DEBT,
      baseTimestamp: Date.now(),
      recordDate: new Date().toISOString().slice(0, 10),
      dollarsPerSecond: FALLBACK_DOLLARS_PER_SECOND,
      rateFromApi: false,
      usedFallback: true,
    }
  }
}
