import { Link } from 'react-router-dom'

export function AboutPage() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-4 py-10 md:py-14">
        <h1 className="font-display text-4xl font-bold tracking-tight">About EggDex</h1>

        <div className="prose-egg mt-6 space-y-4 text-[15px] leading-relaxed text-ink/90">
          <p>
            Hi, I&apos;m Jake. I eat a <em>lot</em> of eggs. Maybe not the most of anyone you know,
            but enough that I had to ask myself, &quot;What&apos;s my unit cost?&quot; Enough that
            I&apos;ve wondered how Gaston afforded his egg habit.
          </p>
          <p>
            I buy egg whites in bulk from Costco and regular eggs—usually the 30-count—to improve
            per-egg unit cost without missing the yolky goodness. Relatable? Probably not yet. But
            like a lot of people, I try to eat more consciously and hunt for a good deal. The best
            way to do that is knowing what you want and where to find it. That&apos;s EggDex.
          </p>
        </div>

        <div className="mt-10 space-y-6">
          <section>
            <h2 className="font-display text-xl font-semibold">
              <Link to="/" className="text-ink underline decoration-eggregator/50 underline-offset-4 hover:text-eggregator hover:decoration-eggregator">
                Map
              </Link>
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Pan and zoom the USA. Store pins show latest prices by brand, pack size, and farming
              attributes. Filter by organic, cage-free, and more. Verified and eggregator data show
              by default; turn on Unverified to see community submissions.
            </p>
          </section>
          <section>
            <h2 className="font-display text-xl font-semibold">
              <Link to="/debt-clock" className="text-ink underline decoration-eggregator/50 underline-offset-4 hover:text-eggregator hover:decoration-eggregator">
                Egg Debt Clock
              </Link>
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              As we all know, money isnt real.  I prefer to view the U.S. debt clock denominated in eggs: national debt divided by EggDex&apos;s trusted
              average unit cost. The golden yolky standard.How many trillion eggs deep are we?
            </p>
          </section>
          <section>
            <h2 className="font-display text-xl font-semibold">
              <Link to="/submit" className="text-ink underline decoration-eggregator/50 underline-offset-4 hover:text-eggregator hover:decoration-eggregator">
                Submit
              </Link>
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              No login. Drop a price in about a minute. Anonymous submissions are marked{' '}
              <strong>Unverified</strong>. If you have an eggregator code, your submissions are
              trusted.
            </p>
          </section>
        </div>

        <section className="mt-10 rounded-2xl bg-eggregator/10 p-5 ring-1 ring-eggregator/20">
          <h2 className="font-display text-xl font-semibold text-eggregator">Become an eggregator</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink/80">
            EggDex stays open without forcing accounts. Core data is seeded and verified by the
            project. Anyone can submit; those prices stay clearly marked unverified.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink/80">
            Email{' '}
            <a href="mailto:support@eggdex.org?subject=Eggregator" className="font-medium text-eggregator underline">
              support@eggdex.org
            </a>{' '}
            and attest that you actually care about this project—you&apos;ll shop eggs, you&apos;ll
            report honestly, you won&apos;t spam garbage—and you can get a personal{' '}
            <strong>eggregator code</strong>. Use it on the submit form and your prices join the
            authorized eggregators (trusted for maps, trends, and the debt clock).
          </p>
          <p className="mt-4 text-sm font-medium text-eggregator">
            Use subject &quot;Eggregator&quot; and include a short note about why you care.
          </p>
        </section>

        <p className="mt-12 text-center text-xs text-ink-muted">
          Built for the unit-cost obsessed. Crack responsibly.
        </p>
      </div>
    </div>
  )
}
