import type { LandingContent } from "../content"

export interface LandingStatsStripProps {
  stats: LandingContent["stats"]
}

export function LandingStatsStrip({ stats }: LandingStatsStripProps) {
  return (
    <section className="border-b border-border/60 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-border/70">
          {stats.map((item) => (
            <div key={item.label} className="lg:px-6 lg:first:pl-0 lg:last:pr-0">
              <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {item.label}
              </dt>
              <dd className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
                {item.value}
              </dd>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
