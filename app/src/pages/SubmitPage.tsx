import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEFAULT_BRANDS, DEFAULT_CHAINS } from '../data/demo'
import { fetchBrands, fetchStoreChains, lookupZip } from '../lib/api'
import { submitPrice } from '../lib/submit'
import type { EggColor, EggSize } from '../types/eggdex'
import { isSupabaseConfigured } from '../lib/supabase'

const STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD',
  'MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC',
  'SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','DC',
]

const COUNTS = [6, 12, 18, 24, 30, 36, 60]

export function SubmitPage() {
  const navigate = useNavigate()
  const [chains, setChains] = useState(DEFAULT_CHAINS)
  const [brands, setBrands] = useState(DEFAULT_BRANDS)
  const [chainName, setChainName] = useState('')
  const [chainQuery, setChainQuery] = useState('')
  const [brand, setBrand] = useState('')
  const [brandQuery, setBrandQuery] = useState('')
  const [zip, setZip] = useState('')
  const [stateCode, setStateCode] = useState('WA')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [price, setPrice] = useState('')
  const [count, setCount] = useState(12)
  const [size, setSize] = useState<EggSize>('L')
  const [color, setColor] = useState<EggColor>('white')
  const [isOrganic, setIsOrganic] = useState(false)
  const [isCageFree, setIsCageFree] = useState(false)
  const [isFreeRange, setIsFreeRange] = useState(false)
  const [isPastureRaised, setIsPastureRaised] = useState(false)
  const [purchased, setPurchased] = useState(true)
  const [submitterLabel, setSubmitterLabel] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [lat, setLat] = useState<number | undefined>()
  const [lng, setLng] = useState<number | undefined>()
  const [status, setStatus] = useState<'idle' | 'submitting' | 'ok' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [zipError, setZipError] = useState('')

  useEffect(() => {
    void (async () => {
      const [b, c] = await Promise.all([fetchBrands(), fetchStoreChains()])
      if (b.length) setBrands(b)
      if (c.length) setChains(c)
    })()
  }, [])

  const unitCost = useMemo(() => {
    const p = parseFloat(price)
    if (!Number.isFinite(p) || count <= 0) return null
    return p / count
  }, [price, count])

  const filteredChains = chains
    .filter((c) => c.toLowerCase().includes(chainQuery.toLowerCase()))
    .slice(0, 6)

  const filteredBrands = brands
    .filter((b) => b.toLowerCase().includes(brandQuery.toLowerCase()))
    .slice(0, 6)

  const resolveZip = async (z: string) => {
    if (!/^\d{5}$/.test(z)) {
      setZipError('ZIP must be 5 digits')
      return
    }
    setZipError('')
    const hit = await lookupZip(z)
    if (hit) {
      setLat(hit.lat)
      setLng(hit.lng)
      if (hit.city) setCity(hit.city)
      setStateCode(hit.state_code)
      return
    }
    setLat(undefined)
    setLng(undefined)
    setZipError('Unknown ZIP — use a valid 5-digit US ZIP')
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{5}$/.test(zip)) {
      setZipError('ZIP must be 5 digits')
      return
    }
    if (!chainName || !brand || !price) {
      setStatus('error')
      setMessage('Store, brand, and price are required.')
      return
    }

    let submitLat = lat
    let submitLng = lng
    if (submitLat == null || submitLng == null) {
      const hit = await lookupZip(zip)
      if (hit) {
        submitLat = hit.lat
        submitLng = hit.lng
        setLat(hit.lat)
        setLng(hit.lng)
        if (hit.city) setCity(hit.city)
        setStateCode(hit.state_code)
      }
    }

    if (submitLat == null || submitLng == null) {
      setStatus('error')
      setMessage('Unknown ZIP code. Use a valid 5-digit US ZIP.')
      setZipError('Unknown ZIP — use a valid 5-digit US ZIP')
      return
    }

    setStatus('submitting')
    setMessage('')

    // Demo mode: pretend success
    if (!isSupabaseConfigured) {
      await new Promise((r) => setTimeout(r, 500))
      setStatus('ok')
      setMessage(
        inviteCode.trim()
          ? 'Demo mode: would submit as eggregator. Connect Supabase to save for real.'
          : 'Demo mode: would submit as unverified. Connect Supabase to save for real.',
      )
      return
    }

    const result = await submitPrice({
      chainName,
      brand,
      zip,
      stateCode,
      city: city || undefined,
      address: address || undefined,
      price: parseFloat(price),
      count,
      size,
      color,
      isOrganic,
      isCageFree,
      isFreeRange,
      isPastureRaised,
      purchased,
      submitterLabel: submitterLabel || undefined,
      inviteCode: inviteCode || undefined,
      lat: submitLat,
      lng: submitLng,
    })

    if (!result.ok) {
      setStatus('error')
      setMessage(result.error)
      return
    }

    setStatus('ok')
    setMessage(result.message)
    const flyLat = result.lat ?? submitLat
    const flyLng = result.lng ?? submitLng
    const params = new URLSearchParams({ unverified: '1' })
    if (flyLat != null && flyLng != null) {
      params.set('lat', String(flyLat))
      params.set('lng', String(flyLng))
    }
    setTimeout(() => navigate(`/?${params.toString()}`), 1800)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-xl px-4 py-8 md:py-12">
        <h1 className="font-display text-3xl font-bold tracking-tight">Submit a price</h1>
        <p className="mt-2 text-sm text-ink-muted">
          No account needed. Anonymous submissions are marked <strong>Unverified</strong>. Have an
          eggregator code? Your prices count as trusted.
        </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-8">
          {/* Where */}
          <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <h2 className="font-display text-lg font-semibold">Where</h2>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Store
              </label>
              {chainName ? (
                <div className="flex items-center justify-between rounded-xl bg-shell px-3 py-2">
                  <span className="font-medium">{chainName}</span>
                  <button
                    type="button"
                    className="text-xs text-ink-muted hover:text-ink"
                    onClick={() => {
                      setChainName('')
                      setChainQuery('')
                    }}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <input
                    value={chainQuery}
                    onChange={(e) => setChainQuery(e.target.value)}
                    placeholder="Search Costco, Trader Joe's…"
                    className="w-full rounded-xl border-0 bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                  />
                  {chainQuery && (
                    <div className="mt-1 overflow-hidden rounded-xl bg-white ring-1 ring-black/5">
                      {filteredChains.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm hover:bg-shell"
                          onClick={() => {
                            setChainName(c)
                            setChainQuery('')
                          }}
                        >
                          {c}
                        </button>
                      ))}
                      {!filteredChains.includes(chainQuery) && (
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm text-moss hover:bg-shell"
                          onClick={() => {
                            setChainName(chainQuery)
                            setChainQuery('')
                          }}
                        >
                          Use “{chainQuery}”
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  ZIP
                </label>
                <input
                  value={zip}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 5)
                    setZip(v)
                    if (v.length === 5) void resolveZip(v)
                  }}
                  inputMode="numeric"
                  placeholder="98108"
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                />
                {zipError && <p className="mt-1 text-xs text-red-600">{zipError}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  State
                </label>
                <select
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                >
                  {STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  City <span className="normal-case font-normal">(optional)</span>
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Address <span className="normal-case font-normal">(optional)</span>
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                />
              </div>
            </div>

            {lat != null && lng != null && (
              <p className="text-xs text-moss">
                Map pin ready · {lat.toFixed(3)}, {lng.toFixed(3)}
              </p>
            )}
          </section>

          {/* What */}
          <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <h2 className="font-display text-lg font-semibold">What</h2>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Brand
              </label>
              {brand ? (
                <div className="flex items-center justify-between rounded-xl bg-shell px-3 py-2">
                  <span className="font-medium">{brand}</span>
                  <button
                    type="button"
                    className="text-xs text-ink-muted hover:text-ink"
                    onClick={() => {
                      setBrand('')
                      setBrandQuery('')
                    }}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <input
                    value={brandQuery}
                    onChange={(e) => setBrandQuery(e.target.value)}
                    placeholder="Vital Farms, Kirkland…"
                    className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                  />
                  {brandQuery && (
                    <div className="mt-1 overflow-hidden rounded-xl bg-white ring-1 ring-black/5">
                      {filteredBrands.map((b) => (
                        <button
                          key={b}
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm hover:bg-shell"
                          onClick={() => {
                            setBrand(b)
                            setBrandQuery('')
                          }}
                        >
                          {b}
                        </button>
                      ))}
                      {!filteredBrands.includes(brandQuery) && (
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm text-moss hover:bg-shell"
                          onClick={() => {
                            setBrand(brandQuery)
                            setBrandQuery('')
                          }}
                        >
                          Use “{brandQuery}”
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Price ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="4.99"
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Count
                </label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                >
                  {COUNTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Unit cost
                </label>
                <div className="rounded-xl bg-moss/10 px-3 py-2.5 font-mono text-sm font-semibold text-moss">
                  {unitCost != null ? `$${unitCost.toFixed(3)}` : '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Size
                </label>
                <select
                  value={size}
                  onChange={(e) => setSize(e.target.value as EggSize)}
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                >
                  {(['S', 'M', 'L', 'XL'] as EggSize[]).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Color
                </label>
                <select
                  value={color}
                  onChange={(e) => setColor(e.target.value as EggColor)}
                  className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
                >
                  <option value="white">White</option>
                  <option value="brown">Brown</option>
                </select>
              </div>
            </div>
          </section>

          {/* Attrs + trust */}
          <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
            <h2 className="font-display text-lg font-semibold">Attributes &amp; trust</h2>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['Organic', isOrganic, setIsOrganic],
                  ['Cage-free', isCageFree, setIsCageFree],
                  ['Free-range', isFreeRange, setIsFreeRange],
                  ['Pasture-raised', isPastureRaised, setIsPastureRaised],
                  ['Purchased', purchased, setPurchased],
                ] as const
              ).map(([label, val, set]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => set(!val)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    val ? 'bg-moss text-white' : 'bg-shell text-ink-muted ring-1 ring-shell-dim'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Display name <span className="normal-case font-normal">(optional)</span>
              </label>
              <input
                value={submitterLabel}
                onChange={(e) => setSubmitterLabel(e.target.value)}
                placeholder="anon"
                maxLength={64}
                className="w-full rounded-xl bg-shell px-3 py-2.5 outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-yolk"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Eggregator code <span className="normal-case font-normal">(optional)</span>
              </label>
              <input
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="EGG-XXXXX-XXXXX-XXXXX"
                className="w-full rounded-xl bg-shell px-3 py-2.5 font-mono outline-none ring-1 ring-shell-dim focus:ring-2 focus:ring-eggregator"
              />
              <p className="mt-1 text-xs text-ink-muted">
                Want one? Email{' '}
                <a href="mailto:support@eggdex.org?subject=Eggregator" className="text-eggregator underline">
                  support@eggdex.org
                </a>{' '}
                — or see{' '}
                <Link to="/about" className="text-eggregator underline">
                  About
                </Link>
                .
              </p>
            </div>
          </section>

          {message && (
            <div
              className={`rounded-xl px-4 py-3 text-sm ${
                status === 'error' ? 'bg-red-50 text-red-800' : 'bg-moss/10 text-moss'
              }`}
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={status === 'submitting' || status === 'ok'}
            className="w-full rounded-full bg-ink py-3.5 text-sm font-semibold text-shell shadow-lg transition hover:bg-ink/90 disabled:opacity-60"
          >
            {status === 'submitting' ? 'Submitting…' : status === 'ok' ? 'Submitted!' : 'Submit price'}
          </button>
        </form>
      </div>
    </div>
  )
}
