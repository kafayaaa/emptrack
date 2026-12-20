import {
  ArrowDown,
  ArrowRight,
  Database,
  Globe,
  RefreshCw,
  Server,
  Shield,
  ShieldCheck,
  Workflow,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { LandingContent } from "../content"

export interface LandingArchitectureProps {
  architecture: LandingContent["architecture"]
}

const LAYER_ICONS = [Globe, Shield, Server, Database] as const
const PILLAR_ICONS = [ShieldCheck, RefreshCw, Workflow] as const

export function LandingArchitecture({ architecture }: LandingArchitectureProps) {
  return (
    <section
      id="arsitektur"
      aria-labelledby="architecture-heading"
      className="scroll-mt-20 border-b border-border/60 bg-muted/25 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <Badge variant="secondary" className="font-medium">
            {architecture.eyebrow}
          </Badge>
          <h2
            id="architecture-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl"
          >
            {architecture.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {architecture.description}
          </p>
        </div>

        {/* 4-layer request pipeline */}
        <ol className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-4 lg:gap-5">
          {architecture.layers.map((layer, index) => {
            const Icon = LAYER_ICONS[index % LAYER_ICONS.length]!
            const isLast = index === architecture.layers.length - 1
            return (
              <li key={layer.step} className="relative flex flex-col">
                <Card className="h-full border-border/80 bg-card shadow-xs">
                  <CardContent className="flex h-full flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-muted-foreground">
                        {layer.step}
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                      {layer.title}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] font-medium text-primary">
                      {layer.subtitle}
                    </p>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {layer.description}
                    </p>

                    <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                      {layer.tags.map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="rounded-md font-mono text-[10px] font-medium"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {!isLast ? (
                  <>
                    <div
                      aria-hidden="true"
                      className="flex justify-center py-1.5 text-muted-foreground/70 lg:hidden"
                    >
                      <ArrowDown className="size-4" />
                    </div>
                    <div
                      aria-hidden="true"
                      className="hidden text-muted-foreground/70 lg:absolute lg:top-1/2 lg:-right-4 lg:z-10 lg:flex lg:-translate-y-1/2"
                    >
                      <span className="flex size-6 items-center justify-center rounded-full border border-border bg-background shadow-xs">
                        <ArrowRight className="size-3.5" />
                      </span>
                    </div>
                  </>
                ) : null}
              </li>
            )
          })}
        </ol>

        {/* Engineering reliability pillars */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {architecture.pillars.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index % PILLAR_ICONS.length]!
            return (
              <div
                key={pillar.title}
                className="flex items-start gap-3.5 rounded-xl border border-border/70 bg-background/80 p-5"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{pillar.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {pillar.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
