import Link from "next/link"
import { ArrowLeft, FileQuestion } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function ApprovalNotFound() {
  return (
    <section className="flex min-h-[350px] flex-col items-center justify-center rounded-xl border border-border bg-card p-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <FileQuestion className="size-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-foreground">Pengajuan Tidak Ditemukan</h1>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
        Pengajuan approval yang Anda cari tidak tersedia atau telah dihapus.
      </p>
      <Link href="/approvals" className="mt-6">
        <Button variant="outline" size="sm" className="gap-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Kembali ke Approvals</span>
        </Button>
      </Link>
    </section>
  )
}
