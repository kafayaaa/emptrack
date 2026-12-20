export type LandingLocale = "id" | "en"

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

export const LANDING_LOCALE_OPTIONS: readonly {
  value: LandingLocale
  shortLabel: string
  label: string
}[] = [
  { value: "id", shortLabel: "ID", label: "Bahasa Indonesia (ID)" },
  { value: "en", shortLabel: "EN", label: "English (EN)" },
]

export const LANDING_CONTENT: Record<LandingLocale, LandingContent> = {
  id: {
    meta: {
      localeLabel: "ID",
      switchLanguageAria: "Pilih bahasa halaman",
    },
    nav: {
      homeAria: "Beranda EmpTrack",
      primaryNavAria: "Navigasi utama",
      features: "Fitur",
      architecture: "Arsitektur",
      techStack: "Tech Stack",
      login: "Masuk",
      dashboard: "Ke Dashboard",
      openMenuAria: "Buka menu navigasi",
      menuTitle: "Navigasi EmpTrack",
      menuDescription: "Jelajahi fitur, arsitektur sistem, dan akses workspace.",
    },
    hero: {
      eyebrow: "Platform Operasional Enterprise · Next.js 16 + Laravel 13",
      headlineStart: "Satu platform terpadu untuk ",
      headlineAccent: "karyawan, aset, dan persetujuan.",
      description:
        "EmpTrack mengelola 50.000+ data karyawan dengan tabel ter-virtualisasi, inventaris aset berjejak audit JSONB imutabel, analitik ter-cache Redis, dan mesin approval multi-level di balik arsitektur BFF yang aman.",
      primaryCtaLogin: "Masuk ke Workspace",
      primaryCtaDashboard: "Ke Dashboard",
      secondaryCta: "Lihat Fitur",
      trustPoints: [
        "50k+ data karyawan siap pakai",
        "10k+ aset dengan audit snapshot",
        "Sanctum HttpOnly Cookie BFF",
      ],
      preview: {
        badge: "Pratinjau UI · Data Ilustrasi",
        browserUrl: "emptrack.app/dashboard",
        bffStatus: "BFF HttpOnly Aktif",
        kpis: [
          { label: "Total Karyawan", value: "50.000", note: "Indeks pg_trgm" },
          { label: "Total Aset", value: "10.000", note: "Snapshot JSONB" },
          { label: "Proyek Aktif", value: "3.000", note: "Cache Redis 7" },
        ],
        statusTitle: "Distribusi Status Aset",
        statusSubtitle: "Ringkasan agregasi SQL ter-cache",
        statusSegments: [
          { label: "Ditugaskan", value: "62%", percent: 62 },
          { label: "Tersedia", value: "26%", percent: 26 },
          { label: "Servis", value: "8%", percent: 8 },
          { label: "Afkir", value: "4%", percent: 4 },
        ],
        workflowTitle: "Alur Approval Multi-Level",
        workflowTag: "Assign Aset #AST-1042",
        workflowSteps: [
          { level: "Lv 1", role: "Manager Langsung", status: "Disetujui", state: "approved" },
          { level: "Lv 2", role: "HR / Approver", status: "Menunggu", state: "pending" },
          {
            level: "Lv 3",
            role: "Efek Otomatis",
            status: "AssignAssetAction",
            state: "queued",
          },
        ],
        caption: "Contoh visual dashboard dan rantai approval — bukan data akun aktif.",
      },
    },
    stats: [
      {
        value: "50.000+",
        label: "Baris Karyawan",
        detail: "Tabel virtualized dengan pencarian trigram GIN",
      },
      {
        value: "10.000+",
        label: "Aset Terlacak",
        detail: "Riwayat assign & return imutabel berbasis JSONB",
      },
      {
        value: "5 Role / 31",
        label: "Matriks RBAC",
        detail: "Spatie permission granular & employee self-scoping",
      },
      {
        value: "5 detik",
        label: "Timeout Guard BFF",
        detail: "AbortSignal.timeout() dengan respons 504 terstruktur",
      },
    ],
    features: {
      eyebrow: "Kemampuan Inti",
      title: "Dirancang untuk skala besar, keamanan, dan kejelasan audit.",
      description:
        "Setiap modul dibangun end-to-end antara Next.js 16 BFF, Laravel 13 API, PostgreSQL 17, dan Redis 7 dengan validasi ketat di kedua sisi.",
      items: [
        {
          key: "virtualizedTable",
          badge: "Performa",
          title: "Tabel 50k+ Virtualized",
          description:
            "Rendering baris mulus menggunakan TanStack Virtual dengan pencarian server-side pg_trgm GIN, sorting, filter tersinkron URL (nuqs), dan kontrol visibilitas kolom.",
          highlights: ["TanStack Virtual", "pg_trgm GIN", "nuqs URL Sync"],
          codeSnippet: "GET /api/employees?filter[search]=...&sort=-hire_date",
        },
        {
          key: "rbac",
          badge: "Otorisasi",
          title: "RBAC 5 Role & 31 Permission",
          description:
            "Kontrol akses berlapis dengan Spatie Laravel Permission dan policy backend, lengkap dengan bypass Gate::before untuk Super Admin serta self-scoping untuk Employee.",
          highlights: ["5 Role", "31 Permission", "Policy Scoping"],
          codeSnippet: "Gate::before -> Super Admin | self-scope Employee",
        },
        {
          key: "assetAudit",
          badge: "Integritas Data",
          title: "Asset Audit Trail JSONB",
          description:
            "Setiap transaksi assign dan return dijalankan di dalam DB::transaction dengan lockForUpdate() dan menyimpan snapshot JSONB imutabel saat transaksi terjadi.",
          highlights: ["lockForUpdate()", "JSONB Imutabel", "Auto-Return Guard"],
          codeSnippet: "asset_assignments -> *_snapshot (jsonb)",
        },
        {
          key: "approvalEngine",
          badge: "Workflow",
          title: "Multi-Level Approval Engine",
          description:
            "Rantai persetujuan dapat dikonfigurasi dan diurutkan ulang, menyelesaikan approver berdasar hierarki manager_id + position.level, dengan terminasi dini saat ditolak dan notifikasi antrean Horizon.",
          highlights: ["Chain Reorder", "Early Rejection", "Horizon Mail"],
          codeSnippet: "Approve -> AssignAssetAction / ReturnAssetAction",
        },
        {
          key: "redisAnalytics",
          badge: "Analitik",
          title: "Analytics Redis Cache",
          description:
            "KPI ringkasan dashboard dihitung lewat agregasi SQL teroptimasi lalu di-cache di Redis 7 dan diinvalidasi secara event-driven setiap terjadi mutasi data.",
          highlights: ["Redis 7 Cache", "SQL Aggregation", "Event Invalidation"],
          codeSnippet: "key: dashboard:summary",
        },
        {
          key: "bffArchitecture",
          badge: "Keamanan",
          title: "Arsitektur BFF (HttpOnly Cookie)",
          description:
            "Route Handler Next.js 16 menyimpan token Sanctum murni di cookie HttpOnly SameSite=Lax sehingga tidak pernah tersentuh JavaScript browser, dilengkapi proxy.ts guard dan validasi Zod.",
          highlights: ["HttpOnly Cookie", "proxy.ts Guard", "Zod Contract"],
          codeSnippet: "AbortSignal.timeout(5000) -> 504 UPSTREAM_TIMEOUT",
        },
      ],
      rbacRoles: ["Super Admin", "HR Staff", "Inventory Staff", "Manager", "Employee"],
      auditSnapshots: ["employee_snapshot", "asset_snapshot", "assigned_by_snapshot"],
      approvalStates: [
        { label: "Resolve Hierarki", note: "manager_id + level" },
        { label: "Snapshot Approver", note: "approver_snapshot" },
        { label: "Side Effect & Mail", note: "ShouldQueue" },
      ],
      redisMeta: {
        keyLabel: "dashboard:summary",
        eventsLabel: "EmployeeMutated · AssetMutated",
      },
      bffHops: ["Browser (Cookie)", "Next.js BFF", "Laravel API"],
    },
    architecture: {
      eyebrow: "Arsitektur Sistem",
      title: "Alur request end-to-end tanpa membocorkan token ke browser.",
      description:
        "Pemisahan tanggung jawab tegas antara UI client, lapisan Next.js Backend-for-Frontend, REST API Laravel 13, serta infrastruktur data dan antrean.",
      layers: [
        {
          step: "01",
          title: "Browser & React 19 UI",
          subtitle: "TanStack Query · RHF · nuqs",
          description:
            "Berinteraksi hanya dengan origin yang sama via JSON dan cookie HttpOnly. Token Sanctum tidak pernah masuk ke localStorage atau memori JS.",
          tags: ["Same-Origin", "No Token in JS"],
        },
        {
          step: "02",
          title: "Next.js 16 BFF + proxy.ts",
          subtitle: "/api/* Route Handlers · Zod 4",
          description:
            "Memvalidasi kontrak payload, menjaga sesi idle/expired, meneruskan header Bearer ke upstream, dan melindungi request dengan timeout 5 detik.",
          tags: ["HttpOnly SameSite=Lax", "Timeout 5s"],
        },
        {
          step: "03",
          title: "Laravel 13 REST API",
          subtitle: "/api/v1/* · Sanctum · Spatie RBAC",
          description:
            "Menjalankan Domain Actions transaksional, otorisasi policy per resource, Spatie QueryBuilder, serta event listener untuk cache dan notifikasi.",
          tags: ["DB::transaction", "lockForUpdate()"],
        },
        {
          step: "04",
          title: "Data, Cache & Queue",
          subtitle: "PostgreSQL 17 · Redis 7 · Horizon",
          description:
            "Menyimpan data relasional dan snapshot JSONB, meng-cache KPI agregat SQL di Redis, serta memproses email approval asinkron ke Mailpit.",
          tags: ["pg_trgm", "jsonb", "Mailpit"],
        },
      ],
      pillars: [
        {
          title: "Hardening Keamanan HTTP",
          description:
            "Content-Security-Policy ketat tanpa unsafe-eval di produksi, HSTS, X-Frame-Options DENY, nosniff, COOP, dan CORP same-origin.",
        },
        {
          title: "Ketahanan & Anti Double-Submit",
          description:
            "Kontrol UI nonaktif saat mutasi berjalan, transaksi database terkunci, validasi keunikan, dan penanganan timeout upstream 504.",
        },
        {
          title: "Full-Stack CI Gate",
          description:
            "GitHub Actions memvalidasi TypeScript, ESLint, Prettier, Vitest, build Next.js, Laravel Pint, PHPStan/Larastan, dan Pest di PostgreSQL 17 + Redis 7.",
        },
      ],
    },
    techStack: {
      eyebrow: "Teknologi Utama",
      title: "Stack modern yang teruji untuk aplikasi operasional.",
      description:
        "Dipilih berdasarkan keandalan tipe data, performa query skala besar, serta kemudahan pemeliharaan jangka panjang.",
      groups: [
        {
          category: "Frontend",
          description: "Antarmuka cepat, aksesibel, dan type-safe.",
          items: [
            "Next.js 16 (App Router)",
            "React 19 & TypeScript 5",
            "Tailwind CSS 4 (OKLCH)",
            "shadcn/ui & Base UI",
            "Zod 4 & React Hook Form",
          ],
        },
        {
          category: "State & Data UI",
          description: "Sinkronisasi server state dan tabel besar.",
          items: [
            "TanStack Query v5",
            "TanStack Table",
            "TanStack Virtual",
            "nuqs URL State",
            "Sonner Toasts",
          ],
        },
        {
          category: "Backend & Data",
          description: "API REST transaksional dan caching event-driven.",
          items: [
            "Laravel 13 (PHP 8.4)",
            "Sanctum & Spatie RBAC",
            "Spatie QueryBuilder",
            "PostgreSQL 17 (pg_trgm, JSONB)",
            "Redis 7 & Laravel Horizon",
          ],
        },
        {
          category: "QA & Infrastruktur",
          description: "Pengujian otomatis dan environment reproducible.",
          items: [
            "Vitest & Pest PHP",
            "ESLint & Prettier",
            "Laravel Pint & Larastan",
            "Docker Compose & Mailpit",
            "GitHub Actions CI",
          ],
        },
      ],
    },
    cta: {
      eyebrow: "Siap Menjelajahi Workspace?",
      title: "Kelola tim, aset, dan persetujuan dalam satu alur yang rapi.",
      description:
        "Masuk dengan akun perusahaan untuk mengakses dashboard analitik, tabel ter-virtualisasi 50k+, manajemen aset, dan inbox approval.",
      primaryLogin: "Masuk ke EmpTrack",
      primaryDashboard: "Buka Dashboard",
      secondary: "Pelajari Arsitektur",
    },
    footer: {
      tagline: "Platform operasional enterprise untuk karyawan, aset, dan approval multi-level.",
      navHeading: "Jelajahi",
      workspaceHeading: "Workspace",
      openWorkspace: "Ke Dashboard",
      signIn: "Masuk",
      rights: "EmpTrack.",
      portfolioNote: "Proyek portofolio full-stack · Next.js 16 & Laravel 13",
    },
  },
  en: {
    meta: {
      localeLabel: "EN",
      switchLanguageAria: "Select page language",
    },
    nav: {
      homeAria: "EmpTrack Home",
      primaryNavAria: "Primary navigation",
      features: "Features",
      architecture: "Architecture",
      techStack: "Tech Stack",
      login: "Sign In",
      dashboard: "Go to Dashboard",
      openMenuAria: "Open navigation menu",
      menuTitle: "EmpTrack Navigation",
      menuDescription: "Explore core features, system architecture, and workspace access.",
    },
    hero: {
      eyebrow: "Enterprise Operations Platform · Next.js 16 + Laravel 13",
      headlineStart: "One unified platform for ",
      headlineAccent: "employees, assets, and approvals.",
      description:
        "EmpTrack manages 50,000+ employee records with virtualized tables, company assets with immutable JSONB audit trails, Redis-cached analytics, and a multi-level approval engine behind a secure BFF architecture.",
      primaryCtaLogin: "Sign In to Workspace",
      primaryCtaDashboard: "Go to Dashboard",
      secondaryCta: "Explore Features",
      trustPoints: [
        "50k+ seeded employee records",
        "10k+ tracked assets with snapshots",
        "Sanctum HttpOnly Cookie BFF",
      ],
      preview: {
        badge: "UI Preview · Illustrative Data",
        browserUrl: "emptrack.app/dashboard",
        bffStatus: "BFF HttpOnly Active",
        kpis: [
          { label: "Total Employees", value: "50,000", note: "pg_trgm indexed" },
          { label: "Total Assets", value: "10,000", note: "JSONB snapshots" },
          { label: "Active Projects", value: "3,000", note: "Redis 7 cached" },
        ],
        statusTitle: "Asset Status Distribution",
        statusSubtitle: "Cached SQL aggregation summary",
        statusSegments: [
          { label: "Assigned", value: "62%", percent: 62 },
          { label: "Available", value: "26%", percent: 26 },
          { label: "Maintenance", value: "8%", percent: 8 },
          { label: "Retired", value: "4%", percent: 4 },
        ],
        workflowTitle: "Multi-Level Approval Flow",
        workflowTag: "Assign Asset #AST-1042",
        workflowSteps: [
          { level: "Lv 1", role: "Direct Manager", status: "Approved", state: "approved" },
          { level: "Lv 2", role: "HR / Approver", status: "Pending", state: "pending" },
          {
            level: "Lv 3",
            role: "Auto Side Effect",
            status: "AssignAssetAction",
            state: "queued",
          },
        ],
        caption: "Illustrative dashboard and approval chain preview — not live account data.",
      },
    },
    stats: [
      {
        value: "50,000+",
        label: "Employee Rows",
        detail: "Virtualized table backed by trigram GIN search",
      },
      {
        value: "10,000+",
        label: "Tracked Assets",
        detail: "Immutable JSONB assign & return audit history",
      },
      {
        value: "5 Roles / 31",
        label: "RBAC Matrix",
        detail: "Granular Spatie permissions & employee self-scoping",
      },
      {
        value: "5 seconds",
        label: "BFF Timeout Guard",
        detail: "AbortSignal.timeout() returning structured 504 errors",
      },
    ],
    features: {
      eyebrow: "Core Capabilities",
      title: "Engineered for scale, security, and audit clarity.",
      description:
        "Every module is built end-to-end across Next.js 16 BFF, Laravel 13 API, PostgreSQL 17, and Redis 7 with strict contract validation on both sides.",
      items: [
        {
          key: "virtualizedTable",
          badge: "Performance",
          title: "50k+ Virtualized Tables",
          description:
            "Smooth row virtualization with TanStack Virtual paired with server-side pg_trgm GIN search, sorting, URL-synced filters (nuqs), and column visibility controls.",
          highlights: ["TanStack Virtual", "pg_trgm GIN", "nuqs URL Sync"],
          codeSnippet: "GET /api/employees?filter[search]=...&sort=-hire_date",
        },
        {
          key: "rbac",
          badge: "Authorization",
          title: "5-Role RBAC & 31 Permissions",
          description:
            "Layered access control powered by Spatie Laravel Permission and backend policies, including Gate::before bypass for Super Admin and self-scoping for Employee.",
          highlights: ["5 Roles", "31 Permissions", "Policy Scoping"],
          codeSnippet: "Gate::before -> Super Admin | self-scope Employee",
        },
        {
          key: "assetAudit",
          badge: "Data Integrity",
          title: "JSONB Asset Audit Trail",
          description:
            "Transactional assign and return actions execute inside DB::transaction with lockForUpdate(), recording immutable point-in-time JSONB snapshots.",
          highlights: ["lockForUpdate()", "Immutable JSONB", "Auto-Return Guard"],
          codeSnippet: "asset_assignments -> *_snapshot (jsonb)",
        },
        {
          key: "approvalEngine",
          badge: "Workflow",
          title: "Multi-Level Approval Engine",
          description:
            "Configurable, reorderable approval chains with hierarchy resolution via manager_id + position.level, early rejection termination, and Horizon-queued notifications.",
          highlights: ["Chain Reorder", "Early Rejection", "Horizon Mail"],
          codeSnippet: "Approve -> AssignAssetAction / ReturnAssetAction",
        },
        {
          key: "redisAnalytics",
          badge: "Analytics",
          title: "Redis-Cached Analytics",
          description:
            "Dashboard KPIs are computed via SQL aggregation, cached in Redis 7, and invalidated by domain events whenever employee or asset records change.",
          highlights: ["Redis 7 Cache", "SQL Aggregation", "Event Invalidation"],
          codeSnippet: "key: dashboard:summary",
        },
        {
          key: "bffArchitecture",
          badge: "Security",
          title: "BFF Architecture (HttpOnly Cookie)",
          description:
            "Next.js 16 Route Handlers store Sanctum tokens strictly inside HttpOnly SameSite=Lax cookies so browser JavaScript never touches them, backed by proxy.ts and Zod.",
          highlights: ["HttpOnly Cookie", "proxy.ts Guard", "Zod Contract"],
          codeSnippet: "AbortSignal.timeout(5000) -> 504 UPSTREAM_TIMEOUT",
        },
      ],
      rbacRoles: ["Super Admin", "HR Staff", "Inventory Staff", "Manager", "Employee"],
      auditSnapshots: ["employee_snapshot", "asset_snapshot", "assigned_by_snapshot"],
      approvalStates: [
        { label: "Hierarchy Resolve", note: "manager_id + level" },
        { label: "Approver Snapshot", note: "approver_snapshot" },
        { label: "Side Effect & Mail", note: "ShouldQueue" },
      ],
      redisMeta: {
        keyLabel: "dashboard:summary",
        eventsLabel: "EmployeeMutated · AssetMutated",
      },
      bffHops: ["Browser (Cookie)", "Next.js BFF", "Laravel API"],
    },
    architecture: {
      eyebrow: "System Architecture",
      title: "End-to-end request flow without exposing tokens to the browser.",
      description:
        "Clear separation of concerns across the client UI, Next.js Backend-for-Frontend layer, Laravel 13 REST API, and data/queue infrastructure.",
      layers: [
        {
          step: "01",
          title: "Browser & React 19 UI",
          subtitle: "TanStack Query · RHF · nuqs",
          description:
            "Communicates strictly with the same origin via JSON and HttpOnly cookies. Sanctum tokens never enter localStorage or browser memory.",
          tags: ["Same-Origin", "No Token in JS"],
        },
        {
          step: "02",
          title: "Next.js 16 BFF + proxy.ts",
          subtitle: "/api/* Route Handlers · Zod 4",
          description:
            "Validates payload contracts, guards idle/expired sessions, attaches Bearer tokens upstream, and enforces a 5-second timeout.",
          tags: ["HttpOnly SameSite=Lax", "5s Timeout"],
        },
        {
          step: "03",
          title: "Laravel 13 REST API",
          subtitle: "/api/v1/* · Sanctum · Spatie RBAC",
          description:
            "Executes transactional domain actions, per-resource policy checks, Spatie QueryBuilder queries, and cache/notification domain events.",
          tags: ["DB::transaction", "lockForUpdate()"],
        },
        {
          step: "04",
          title: "Data, Cache & Queue",
          subtitle: "PostgreSQL 17 · Redis 7 · Horizon",
          description:
            "Stores relational records and JSONB snapshots, caches SQL-aggregated KPIs in Redis, and dispatches async approval mail to Mailpit.",
          tags: ["pg_trgm", "jsonb", "Mailpit"],
        },
      ],
      pillars: [
        {
          title: "HTTP Security Hardening",
          description:
            "Strict Content-Security-Policy without unsafe-eval in production, HSTS, X-Frame-Options DENY, nosniff, COOP, and same-origin CORP.",
        },
        {
          title: "Resilience & Duplicate Protection",
          description:
            "Disabled controls during pending mutations, locked database transactions, uniqueness checks, and structured 504 upstream timeout handling.",
        },
        {
          title: "Full-Stack CI Gate",
          description:
            "GitHub Actions verifies TypeScript, ESLint, Prettier, Vitest, Next.js build, Laravel Pint, PHPStan/Larastan, and Pest against PostgreSQL 17 + Redis 7.",
        },
      ],
    },
    techStack: {
      eyebrow: "Technology Stack",
      title: "A modern stack built for operational reliability.",
      description:
        "Chosen for end-to-end type safety, large-dataset query performance, and long-term maintainability.",
      groups: [
        {
          category: "Frontend",
          description: "Fast, accessible, type-safe interfaces.",
          items: [
            "Next.js 16 (App Router)",
            "React 19 & TypeScript 5",
            "Tailwind CSS 4 (OKLCH)",
            "shadcn/ui & Base UI",
            "Zod 4 & React Hook Form",
          ],
        },
        {
          category: "State & Data UI",
          description: "Server-state sync and large data grids.",
          items: [
            "TanStack Query v5",
            "TanStack Table",
            "TanStack Virtual",
            "nuqs URL State",
            "Sonner Toasts",
          ],
        },
        {
          category: "Backend & Data",
          description: "Transactional REST API and event-driven caching.",
          items: [
            "Laravel 13 (PHP 8.4)",
            "Sanctum & Spatie RBAC",
            "Spatie QueryBuilder",
            "PostgreSQL 17 (pg_trgm, JSONB)",
            "Redis 7 & Laravel Horizon",
          ],
        },
        {
          category: "QA & Infrastructure",
          description: "Automated quality gates and reproducible setup.",
          items: [
            "Vitest & Pest PHP",
            "ESLint & Prettier",
            "Laravel Pint & Larastan",
            "Docker Compose & Mailpit",
            "GitHub Actions CI",
          ],
        },
      ],
    },
    cta: {
      eyebrow: "Ready to Explore the Workspace?",
      title: "Manage teams, assets, and approvals in one clean flow.",
      description:
        "Sign in with your company account to access the analytics dashboard, 50k+ virtualized tables, asset inventory, and approval inbox.",
      primaryLogin: "Sign In to EmpTrack",
      primaryDashboard: "Open Dashboard",
      secondary: "Review Architecture",
    },
    footer: {
      tagline: "Enterprise operations platform for employees, assets, and multi-level approvals.",
      navHeading: "Explore",
      workspaceHeading: "Workspace",
      openWorkspace: "Go to Dashboard",
      signIn: "Sign In",
      rights: "EmpTrack.",
      portfolioNote: "Full-stack portfolio project · Next.js 16 & Laravel 13",
    },
  },
}
