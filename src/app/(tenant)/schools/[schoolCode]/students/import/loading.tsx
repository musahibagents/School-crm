import { Skeleton } from "@/components/ui/skeleton";

export default function ImportStudentsLoading() {
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Skeleton className="h-5 w-32" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="border rounded-lg p-6">
        <Skeleton className="h-48 w-full" />
      </div>
      <div className="border rounded-lg p-6 space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}
