import { CheckCircle2, Clock3, Layers3, Lock, ShieldCheck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { LandingContent } from "../content"

export interface HeroDashboardPreviewProps {
  preview: LandingContent["hero"]["preview"]
}

const SEGMENT_COLORS = ["bg-primary", "bg-success", "bg-warning", "bg-muted-foreground/45"] as const

export function HeroDashboardPreview({ preview }: HeroDashboardPreviewProps) {
  return (
    <div className="relative mx-auto w-full max-w-xl lg:mx-0 lg:max-w-none">
      {/* Subtle OKLCH glow halo behind the preview frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-[radial-gradient(ellipse_at_top_right,var(--brand-primary-400)_0%,transparent_65%)] opacity-20 blur-2xl dark:opacity-25"
      />

      <Card className="overflow-hidden border-border/80 bg-card/95 py-0 shadow-lg ring-1 ring-border/40 backdrop-blur-xs">
        {/* Browser chrome header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/50 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="size-2.5 rounded-full bg-destructive/70" />
              <span className="size-2.5 rounded-full bg-warning/80" />
              <span className="size-2.5 rounded-full bg-success/75" />
            </div>
            <span className="ml-1 inline-flex items-center gap-1 rounded-md border border-border/70 bg-background px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              <Lock className="size-2.5 text-success" aria-hidden="true" />
              {preview.browserUrl}
            </span>
          </div>

          <Badge
            variant="outline"
            className="border-success/30 bg-success/10 text-[10px] text-success"
          >
            <ShieldCheck className="size-3" aria-hidden="true" />
            {preview.bffStatus}
          </Badge>
        </div>

        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="text-[11px] font-medium">
              {preview.badge}
            </Badge>
            <span className="font-mono text-[10px] text-muted-foreground">dashboard:summary</span>
          </div>

          {/* KPI preview strip */}
          <div className="grid grid-cols-3 gap-2.5">
            {preview.kpis.map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-lg border border-border/70 bg-background/80 p-2.5 sm:p-3"
              >
                <p className="truncate text-[10px] font-medium text-muted-foreground sm:text-[11px]">
                  {kpi.label}
                </p>
                <p className="mt-1 text-base font-bold tracking-tight text-foreground sm:text-xl">
                  {kpi.value}
                </p>
                <p className="mt-0.5 truncate font-mono text-[9px] text-primary sm:text-[10px]">
                  {kpi.note}
                </p>
              </div>
            ))}
          </div>

          {/* Mini asset status chart mirroring AssetStatusChart */}
          <div className="rounded-lg border border-border/70 bg-background/70 p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">{preview.statusTitle}</p>
              <span className="text-[10px] text-muted-foreground">{preview.statusSubtitle}</span>
            </div>

            <div
              aria-hidden="true"
              className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-muted p-0.5"
            >
              {preview.statusSegments.map((segment, index) => (
                <div
                  key={segment.label}
                  style={{ width: `${segment.percent}%` }}
                  className={`${SEGMENT_COLORS[index % SEGMENT_COLORS.length]} first:rounded-l-full last:rounded-r-full`}
                />
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {preview.statusSegments.map((segment, index) => (
                <div key={segment.label} className="flex items-center gap-1.5 text-[11px]">
                  <span
                    aria-hidden="true"
                    className={`size-2 shrink-0 rounded-full ${SEGMENT_COLORS[index % SEGMENT_COLORS.length]}`}
                  />
                  <span className="truncate text-muted-foreground">{segment.label}</span>
                  <span className="ml-auto font-semibold text-foreground">{segment.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Multi-level approval workflow preview */}
          <div className="rounded-lg border border-border/70 bg-muted/35 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Layers3 className="size-3.5 text-primary" aria-hidden="true" />
                <p className="text-xs font-semibold text-foreground">{preview.workflowTitle}</p>
              </div>
              <span className="rounded-md border border-border/70 bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                {preview.workflowTag}
              </span>
            </div>

            <ol className="mt-3 space-y-2">
              {preview.workflowSteps.map((step) => {
                const isApproved = step.state === "approved"
                const isPending = step.state === "pending"
                return (
                  <li
                    key={step.level}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-background px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                        {step.level}
                      </span>
                      <span className="truncate text-xs font-medium text-foreground">
                        {step.role}
                      </span>
                    </div>

                    {isApproved ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        {step.status}
                      </span>
                    ) : isPending ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning-foreground dark:text-warning">
                        <Clock3 className="size-3" aria-hidden="true" />
                        {step.status}
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                        {step.status}
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        </CardContent>
      </Card>

      <p className="mt-2.5 text-center text-[11px] text-muted-foreground lg:text-right">
        {preview.caption}
      </p>
    </div>
  )
}
