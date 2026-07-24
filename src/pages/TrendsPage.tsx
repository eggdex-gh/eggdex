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
import { fetchAllTrustedObservations, fetchDailyAvg } from '../lib/api'
import type { DailyAvg, PriceObservation } from '../types/eggdex'
import { TrustBadge } from '../components/TrustBadge'

export function TrendsPage() {
  const [daily, setDaily] = useState<DailyAvg[]>([])
  const [observations, setObservations] = useState<PriceObservation[]>([])

  useEffect(() => {
    void (async () => {
      const [d, o] = await Promise.all([fetchDailyAvg(90), fetchAllTrustedObservations()])
      setDaily(d)
      setObservations(o)
    })()
  }, [])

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

  const byBrand = useMemo(() => {
    const map = new Map<string, { sum: number; n: number; min: number }>()
    for (const o of observations) {
      const cur = map.get(o.brand) ?? { sum: 0, n: 0, min: Infinity }
      cur.sum += o.unit_cost
      cur.n += 1
      cur.min = Math.min(cur.min, o.unit_cost)
      map.set(o.brand, cur)
    }
    return [...map.entries()]
      .map(([brand, v]) => ({
        brand,
        avg: Number((v.sum / v.n).toFixed(3)),
        min: Number(v.min.toFixed(3)),
        n: v.n,
      }))
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 12)
  }, [observations])

  const budget = useMemo(
    () =>
      [...observations].sort((a, b) => a.unit_cost - b.unit_cost).slice(0, 8),
    [observations],
  )
  const premium = useMemo(
    () =>
      [...observations].sort((a, b) => b.unit_cost - a.unit_cost).slice(0, 8),
    [observations],
  )

  const nationalAvg = useMemo(() => {
    if (!observations.length) return null
    return observations.reduce((s, o) => s + o.unit_cost, 0) / observations.length
  }, [observations])

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">Trends</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Trusted observations only (verified + eggregator).
            </p>
          </div>
          {nationalAvg != null && (
            <div className="rounded-2xl bg-white px-5 py-3 shadow-sm ring-1 ring-black/5">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                National avg unit cost
              </div>
              <div className="font-mono text-2xl font-bold text-moss">
                ${nationalAvg.toFixed(3)}
              </div>
            </div>
          )}
        </div>

        <section className="mt-8 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 md:p-6">
          <h2 className="font-display text-lg font-semibold">Unit cost over time</h2>
          <div className="mt-4 h-64 w-full md:h-80">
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
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 md:p-6">
          <h2 className="font-display text-lg font-semibold">Average by brand</h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byBrand} layout="vertical" margin={{ left: 24 }}>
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
              ${o.unit_cost.toFixed(3)}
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
