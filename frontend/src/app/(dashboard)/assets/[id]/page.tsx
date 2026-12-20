import * as React from "react"
import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { notFound, redirect } from "next/navigation"
import { AssetDetailContainer } from "@/features/assets"
import { getAssetByIdServer } from "@/features/assets/api/assets.server"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

interface AssetDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: AssetDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "assets.detailMeta" })
  const tStatus = await getTranslations({ locale, namespace: "assets.status" })

  let asset
  try {
    asset = await getAssetByIdServer(id)
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(
        buildLoginUrl({
          reason: error.reason,
          redirect: `/assets/${encodeURIComponent(id)}`,
        }),
      )
    }
    if (error instanceof ServerUpstreamError && error.status === 403) {
      return {
        title: t("forbiddenTitle"),
        description: t("forbiddenDesc"),
        robots: {
          index: false,
          follow: false,
        },
      }
    }
    throw error
  }

  if (!asset) {
    return {
      title: t("notFoundTitle"),
      description: t("notFoundDesc", { id }),
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const title = `${asset.name} (${asset.assetTag})`
  const description = t("description", {
    status: tStatus(asset.status),
    name: asset.name,
    tag: asset.assetTag,
  })

  return {
    title,
    description,
    alternates: {
      canonical: `/assets/${asset.id}`,
    },
    openGraph: {
      title: `${asset.name} (${asset.assetTag}) | EmpTrack`,
      description,
      url: `/assets/${asset.id}`,
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `${asset.name} (${asset.assetTag})`,
      description,
    },
  }
}

export default async function AssetDetailPage({ params }: AssetDetailPageProps) {
  const { id } = await params
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "assets" })

  let asset
  try {
    asset = await getAssetByIdServer(id)
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(
        buildLoginUrl({
          reason: error.reason,
          redirect: `/assets/${encodeURIComponent(id)}`,
        }),
      )
    }
    if (error instanceof ServerUpstreamError && error.status === 403) {
      return (
        <AccessDeniedCard
          data-testid="asset-detail-forbidden"
          title={t("detailAccessDeniedTitle")}
          description={t("detailAccessDeniedDesc")}
          backHref="/assets"
          backLabel={t("detail.backToMyAssets")}
        />
      )
    }
    throw error
  }

  if (!asset) {
    notFound()
  }

  return <AssetDetailContainer id={id} initialData={asset} />
}
