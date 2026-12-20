import {
  ArrowRight,
  Database,
  FileJson2,
  GitBranch,
  LockKeyhole,
  ShieldCheck,
  Table2,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { FeatureKey, LandingContent } from "../content"

export interface LandingFeaturesProps {
  features: LandingContent["features"]
}

const FEATURE_ICON_MAP: Record<FeatureKey, LucideIcon> = {
  virtualizedTable: Table2,
  rbac: ShieldCheck,
  assetAudit: FileJson2,
  approvalEngine: GitBranch,
  redisAnalytics: Database,
  bffArchitecture: LockKeyhole,
}

export function LandingFeatures({ features }: LandingFeaturesProps) {
  function renderFeatureVisual(key: FeatureKey) {
    switch (key) {
      case "virtualizedTable":
        return (
          <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/40 p-2.5 font-mono text-[10px] text-muted-foreground">
            <div className="flex items-center justify-between border-b border-border/60 pb-1 text-foreground">
              <span>#EMP-49821</span>
              <span className="text-success">Active</span>
            </div>
            <div className="flex items-center justify-between opacity-85">
              <span>#EMP-49822</span>
              <span>Engineering</span>
            </div>
            <div className="flex items-center justify-between opacity-65">
              <span>#EMP-49823</span>
              <span>Operations</span>
            </div>
          </div>
        )
      case "rbac":
        return (
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-border/70 bg-muted/40 p-2.5">
            {features.rbacRoles.map((role) => (
              <span
                key={role}
                className="rounded-md border border-border/70 bg-background px-2 py-0.5 text-[10px] font-medium text-foreground"
              >
                {role}
              </span>
            ))}
          </div>
        )
      case "assetAudit":
        return (
          <div className="space-y-1 rounded-lg border border-border/70 bg-muted/40 p-2.5 font-mono text-[10px]">
            {features.auditSnapshots.map((snapshot) => (
              <div key={snapshot} className="flex items-center justify-between text-foreground">
                <span className="text-primary">{snapshot}</span>
                <span className="text-muted-foreground">jsonb</span>
              </div>
            ))}
          </div>
        )
      case "approvalEngine":
        return (
          <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/40 p-2.5">
            {features.approvalStates.map((state, index) => (
              <div
                key={state.label}
                className="flex items-center justify-between gap-2 text-[10px]"
              >
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary/12 font-mono text-[9px] text-primary">
                    {index + 1}
                  </span>
                  {state.label}
                </span>
                <span className="font-mono text-muted-foreground">{state.note}</span>
              </div>
            ))}
          </div>
        )
      case "redisAnalytics":
        return (
          <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/40 p-2.5 font-mono text-[10px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-primary">{features.redisMeta.keyLabel}</span>
              <span className="rounded bg-success/15 px-1.5 py-0.5 text-[9px] font-semibold text-success">
                CACHED
              </span>
            </div>
            <p className="truncate text-muted-foreground">{features.redisMeta.eventsLabel}</p>
          </div>
        )
      case "bffArchitecture":
        return (
          <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-border/70 bg-muted/40 p-2.5">
            {features.bffHops.map((hop, index) => (
              <div key={hop} className="flex items-center gap-1">
                <span className="rounded-md border border-border/70 bg-background px-2 py-0.5 text-[10px] font-medium text-foreground">
                  {hop}
                </span>
                {index < features.bffHops.length - 1 ? (
                  <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
                ) : null}
              </div>
            ))}
          </div>
        )
    }
  }

  return (
    <section
      id="fitur"
      aria-labelledby="features-heading"
      className="scroll-mt-20 border-b border-border/60 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <Badge variant="secondary" className="font-medium">
            {features.eyebrow}
          </Badge>
          <h2
            id="features-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl"
          >
            {features.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {features.description}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {features.items.map((item) => {
            const Icon = FEATURE_ICON_MAP[item.key]
            return (
              <Card
                key={item.key}
                data-testid={`feature-card-${item.key}`}
                className="group flex h-full flex-col border-border/80 transition-all duration-200 hover:border-primary/40 hover:shadow-md motion-reduce:transition-none"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <Badge variant="outline" className="text-[11px] font-medium">
                      {item.badge}
                    </Badge>
                  </div>
                  <CardTitle className="mt-4 text-lg font-semibold tracking-tight text-foreground">
                    {item.title}
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="mt-auto space-y-3 pt-1">
                  {renderFeatureVisual(item.key)}

                  <div className="flex flex-wrap gap-1.5">
                    {item.highlights.map((highlight) => (
                      <Badge
                        key={highlight}
                        variant="secondary"
                        className="rounded-md text-[10px] font-medium"
                      >
                        {highlight}
                      </Badge>
                    ))}
                  </div>

                  <p className="truncate rounded-md bg-muted/60 px-2.5 py-1.5 font-mono text-[10px] text-muted-foreground">
                    {item.codeSnippet}
                  </p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </section>
  )
}
