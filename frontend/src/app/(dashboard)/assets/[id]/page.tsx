import * as React from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { AssetDetailContainer } from "@/features/assets"
import { getAssetByIdServer } from "@/features/assets/api/assets.server"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

interface AssetDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: AssetDetailPageProps): Promise<Metadata> {
  const { id } = await params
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
        title: "Akses Ditolak",
        description: "Anda tidak memiliki izin untuk melihat detail aset ini.",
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
      title: "Asset Not Found",
      description: `Asset record with ID "${id}" could not be found.`,
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const title = `${asset.name} (${asset.assetTag})`
  const description = `Spesifikasi lengkap, status ${asset.status}, dan riwayat penugasan untuk ${asset.name} (${asset.assetTag}) di modul inventaris EmpTrack.`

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
          title="Akses Detail Aset Ditolak"
          description="Anda hanya memiliki izin untuk melihat detail aset yang ditugaskan kepada Anda."
          backHref="/assets"
          backLabel="Kembali ke Aset Saya"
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
