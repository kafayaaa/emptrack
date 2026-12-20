import { CheckCircle2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { LandingContent } from "../content"

export interface LandingTechStackProps {
  techStack: LandingContent["techStack"]
}

export function LandingTechStack({ techStack }: LandingTechStackProps) {
  return (
    <section
      id="tech-stack"
      aria-labelledby="tech-stack-heading"
      className="scroll-mt-20 border-b border-border/60 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <Badge variant="secondary" className="font-medium">
            {techStack.eyebrow}
          </Badge>
          <h2
            id="tech-stack-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl"
          >
            {techStack.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {techStack.description}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {techStack.groups.map((group) => (
            <Card key={group.category} className="border-border/80 bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-foreground">
                  {group.category}
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {group.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2.5">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                      <CheckCircle2
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
