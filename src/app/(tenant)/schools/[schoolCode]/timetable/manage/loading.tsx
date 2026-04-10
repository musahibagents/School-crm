import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-80 mt-1" />
      </div>
      <div className="bg-white rounded-xl border p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i}>
              <Skeleton className="h-3 w-20 mb-1" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
          <Skeleton className="h-10 w-full self-end" />
        </div>
      </div>
      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full min-w-[800px]">
          <thead>
            <tr className="bg-gray-50 border-b">
              <th className="px-4 py-3 w-20">
                <Skeleton className="h-4 w-12" />
              </th>
              {Array.from({ length: 6 }).map((_, i) => (
                <th key={i} className="px-2 py-3">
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
                  <td key={col} className="px-2 py-2">
                    <Skeleton className="h-16 w-full rounded-lg" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
