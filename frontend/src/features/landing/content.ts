import idMessages from "../../../messages/id.json"
import enMessages from "../../../messages/en.json"
import { LOCALE_OPTIONS, type Locale } from "@/i18n/config"

export type LandingLocale = Locale

export type FeatureKey =
  | "virtualizedTable"
  | "rbac"
  | "assetAudit"
  | "approvalEngine"
  | "redisAnalytics"
  | "bffArchitecture"

export interface LandingFeatureItem {
  key: FeatureKey
  badge: string
  title: string
  description: string
  highlights: readonly string[]
  codeSnippet: string
}

export interface LandingArchitectureLayer {
  step: string
  title: string
  subtitle: string
  description: string
  tags: readonly string[]
}

export interface LandingTechGroup {
  category: string
  description: string
  items: readonly string[]
}

export interface LandingContent {
  meta: {
    title: string
    description: string
    ogDescription: string
    twitterDescription: string
    localeLabel: string
    switchLanguageAria: string
  }
  nav: {
    homeAria: string
    primaryNavAria: string
    features: string
    architecture: string
    techStack: string
    login: string
    dashboard: string
    openMenuAria: string
    menuTitle: string
    menuDescription: string
  }
  hero: {
    eyebrow: string
    headlineStart: string
    headlineAccent: string
    description: string
    primaryCtaLogin: string
    primaryCtaDashboard: string
    secondaryCta: string
    trustPoints: readonly string[]
    preview: {
      badge: string
      browserUrl: string
      bffStatus: string
      kpis: readonly { label: string; value: string; note: string }[]
      statusTitle: string
      statusSubtitle: string
      statusSegments: readonly { label: string; value: string; percent: number }[]
      workflowTitle: string
      workflowTag: string
      workflowSteps: readonly {
        level: string
        role: string
        status: string
        state: "approved" | "pending" | "queued"
      }[]
      caption: string
    }
  }
  stats: readonly {
    value: string
    label: string
    detail: string
  }[]
  features: {
    eyebrow: string
    title: string
    description: string
    items: readonly LandingFeatureItem[]
    rbacRoles: readonly string[]
    auditSnapshots: readonly string[]
    approvalStates: readonly { label: string; note: string }[]
    redisMeta: { keyLabel: string; eventsLabel: string }
    bffHops: readonly string[]
  }
  architecture: {
    eyebrow: string
    title: string
    description: string
    layers: readonly LandingArchitectureLayer[]
    pillars: readonly {
      title: string
      description: string
    }[]
  }
  techStack: {
    eyebrow: string
    title: string
    description: string
    groups: readonly LandingTechGroup[]
  }
  cta: {
    eyebrow: string
    title: string
    description: string
    primaryLogin: string
    primaryDashboard: string
    secondary: string
  }
  footer: {
    tagline: string
    navHeading: string
    workspaceHeading: string
    openWorkspace: string
    signIn: string
    rights: string
    portfolioNote: string
  }
}

export const LANDING_LOCALE_OPTIONS = LOCALE_OPTIONS

// Single source of truth berasal dari messages/id.json & messages/en.json (namespace: landing)
export const LANDING_CONTENT: Record<LandingLocale, LandingContent> = {
  id: idMessages.landing as LandingContent,
  en: enMessages.landing as LandingContent,
}
