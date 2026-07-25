import { useEffect, useMemo, useState } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts'
import { format, parseISO } from 'date-fns'
import {
  fetchBrandAverages,
  fetchDailyAvg,
  fetchPriceLeaders,
  fetchTrendsOverview,
} from '../lib/api'
import type { BrandAvg, DailyAvg, PriceObservation, TrendsOverview } from '../types/eggdex'
import { TrustBadge } from '../components/TrustBadge'

const DAYS_BACK = 90

export function TrendsPage() {
  const [includeUnverified, setIncludeUnverified] = useState(false)
  const [daily, setDaily] = useState<DailyAvg[]>([])
  const [overview, setOverview] = useState<TrendsOverview | null>(null)
  const [byBrand, setByBrand] = useState<BrandAvg[]>([])
  const [budget, setBudget] = useState<PriceObservation[]>([])
  const [premium, setPremium] = useState<PriceObservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError(null)
      try {
        const [d, o, brands, cheap, pricey] = await Promise.all([
          fetchDailyAvg(DAYS_BACK, includeUnverified),
          fetchTrendsOverview(DAYS_BACK, includeUnverified),
          fetchBrandAverages(DAYS_BACK, includeUnverified, 12),
          fetchPriceLeaders(true, DAYS_BACK, includeUnverified, 8),
          fetchPriceLeaders(false, DAYS_BACK, includeUnverified, 8),
        ])
        if (cancelled) return
        setDaily(d)
        setOverview(o)
        setByBrand(brands)
        setBudget(cheap)
        setPremium(pricey)
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load trends')
        setDaily([])
        setOverview(null)
        setByBrand([])
        setBudget([])
        setPremium([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [includeUnverified])

  const chartData = useMemo(
    () =>
      daily.map((d) => ({
        day: d.day,
        label: format(parseISO(d.day), 'MMM d'),
        avg: Number(d.avg_unit_cost),
        n: d.sample_count,
      })),
    [daily],
  )

  const brandChart = useMemo(
    () =>
      byBrand.map((b) => ({
        brand: b.brand,
        avg: Number(b.avg_unit_cost),
        n: b.sample_count,
      })),
    [byBrand],
  )

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">Trends</h1>
            <p className="mt-1 text-sm text-ink-muted">
              {includeUnverified
                ? 'All observations (verified, eggregator, and unverified).'
                : 'Trusted observations only (verified + eggregator).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-medium text-ink-muted shadow-sm ring-1 ring-black/5">
              <input
                type="checkbox"
                checked={includeUnverified}
                onChange={(e) => setIncludeUnverified(e.target.checked)}
                className="accent-unverified"
              />
              Include unverified
            </label>
            {overview && overview.sample_count > 0 && (
              <div className="rounded-2xl bg-white px-5 py-3 shadow-sm ring-1 ring-black/5">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                  National avg unit cost
                </div>
                <div className="font-mono text-2xl font-bold text-moss">
                  ${Number(overview.avg_unit_cost).toFixed(3)}
                </div>
                <div className="mt-0.5 text-[10px] text-ink-muted">
                  {overview.sample_count} prices · {overview.location_count} locations
                </div>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
            {error}
          </div>
        )}

        {loading && !error && (
          <div className="mt-6 text-sm text-ink-muted">Loading trends…</div>
        )}

        <section className="mt-8 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 md:p-6">
          <h2 className="font-display text-lg font-semibold">Unit cost over time</h2>
          <div className="mt-4 h-64 w-full md:h-80">
            {chartData.length === 0 && !loading ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">
                No observations in this window yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3e6d4" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#5c534c" />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11 }}
                    stroke="#5c534c"
                    tickFormatter={(v) => `$${v}`}
                  />
                  <Tooltip
                    formatter={(v) => [`$${Number(v).toFixed(3)}`, 'Avg / egg']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #f3e6d4' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="avg"
                    stroke="#2f5d3a"
                    strokeWidth={2.5}
                    dot={chartData.length < 3 ? { r: 4 } : false}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 md:p-6">
          <h2 className="font-display text-lg font-semibold">Average by brand</h2>
          <div className="mt-4 h-72 w-full">
            {brandChart.length === 0 && !loading ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">
                No brand data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={brandChart} layout="vertical" margin={{ left: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3e6d4" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="brand" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(v) => [`$${Number(v).toFixed(3)}`, 'Avg / egg']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #f3e6d4' }}
                  />
                  <Bar dataKey="avg" fill="#f5b942" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <LeaderTable title="Budget picks" rows={budget} tone="budget" />
          <LeaderTable title="Premium picks" rows={premium} tone="premium" />
        </div>
      </div>
    </div>
  )
}

function LeaderTable({
  title,
  rows,
  tone,
}: {
  title: string
  rows: PriceObservation[]
  tone: 'budget' | 'premium'
}) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 md:p-5">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <ul className="mt-3 divide-y divide-shell-dim">
        {rows.map((o) => (
          <li key={o.observation_id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">
                {o.brand}{' '}
                <span className="font-normal text-ink-muted">@ {o.chain_name}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                {o.city}, {o.state_code}
                <TrustBadge trust={o.trust} />
              </div>
            </div>
            <div
              className={`shrink-0 font-mono text-sm font-bold ${
                tone === 'budget' ? 'text-moss' : 'text-yolk-deep'
              }`}
            >
              ${Number(o.unit_cost).toFixed(3)}
            </div>
          </li>
        ))}
        {!rows.length && (
          <li className="py-6 text-center text-sm text-ink-muted">No observations yet.</li>
        )}
      </ul>
    </section>
  )
}
