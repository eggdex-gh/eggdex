import { Suspense, lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'

const EggMap = lazy(() =>
  import('./components/EggMap').then((m) => ({ default: m.EggMap })),
)
const SubmitPage = lazy(() =>
  import('./pages/SubmitPage').then((m) => ({ default: m.SubmitPage })),
)
const DebtClockPage = lazy(() =>
  import('./pages/DebtClockPage').then((m) => ({ default: m.DebtClockPage })),
)
const TrendsPage = lazy(() =>
  import('./pages/TrendsPage').then((m) => ({ default: m.TrendsPage })),
)
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
)

function PageFallback() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-ink-muted">
      Loading…
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<EggMap />} />
            <Route path="/debt-clock" element={<DebtClockPage />} />
            <Route path="/trends" element={<TrendsPage />} />
            <Route path="/submit" element={<SubmitPage />} />
            <Route path="/about" element={<AboutPage />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  )
}
