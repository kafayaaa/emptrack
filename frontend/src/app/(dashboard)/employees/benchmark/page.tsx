import { notFound } from "next/navigation"
import { BenchmarkClient } from "./benchmark-client"

export default function BenchmarkPage() {
  if (process.env.NODE_ENV === "production") {
    notFound()
  }

  return <BenchmarkClient />
}
