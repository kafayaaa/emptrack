import type { Metadata } from "next"
import { NotificationsPanel } from "@/features/notifications"

export const metadata: Metadata = {
  title: "Notifikasi",
  description: "Riwayat notifikasi approval dan pembaruan penting akun EmpTrack Anda.",
  alternates: {
    canonical: "/notifications",
  },
}

export default function NotificationsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <NotificationsPanel />
    </div>
  )
}
