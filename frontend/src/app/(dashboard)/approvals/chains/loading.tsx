import { Skeleton } from "@/components/ui/skeleton"

export default function ApprovalChainsLoading() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-8 w-44" />
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-9 w-36" />
      </div>
      <Skeleton className="h-10 w-full max-w-2xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  )
}
