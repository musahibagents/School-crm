import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <div>
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-64 mt-1" />
          </div>
        </div>
        <Skeleton className="h-10 w-40" />
      </div>
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 w-24">
                  <Skeleton className="h-4 w-12" />
                </th>
                {Array.from({ length: 6 }).map((_, i) => (
                  <th key={i} className="px-3 py-3">
                    <Skeleton className="h-4 w-8 mx-auto" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, row) => (
                <tr key={row} className="border-b">
                  <td className="px-4 py-3">
                    <Skeleton className="h-4 w-8" />
                  </td>
                  {Array.from({ length: 6 }).map((_, col) => (
                    <td key={col} className="px-3 py-2">
                      <Skeleton className="h-14 w-full rounded-md" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
