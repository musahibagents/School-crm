import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { Plus, Building2, Eye, Pencil } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import TenantFilters from "./_components/TenantFilters";
import { Suspense } from "react";

export const metadata = { title: "Schools — Super Admin" };

type SearchParams = {
  page?: string;
  search?: string;
  tier?: string;
  status?: string;
};

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireRole(["SUPER_ADMIN"]);

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10));
  const limit = 20;
  const search = searchParams.search?.trim() ?? "";
  const tier = searchParams.tier ?? "";
  const status = searchParams.status ?? "";

  const where: Record<string, unknown> = {};

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { schoolCode: { contains: search.toUpperCase() } },
      { slug: { contains: search.toLowerCase() } },
    ];
  }
  if (tier && ["BASIC", "STANDARD", "PREMIUM", "ENTERPRISE"].includes(tier)) {
    where.subscriptionTier = tier;
  }
  if (
    status &&
    ["TRIAL", "ACTIVE", "PAST_DUE", "SUSPENDED", "CANCELLED"].includes(status)
  ) {
    where.subscriptionStatus = status;
  }

  const [tenants, total] = await Promise.all([
    prisma.tenant.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        slug: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        createdAt: true,
        _count: { select: { students: true } },
      },
    }),
    prisma.tenant.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams();
    if (search) p.set("search", search);
    if (tier) p.set("tier", tier);
    if (status) p.set("status", status);
    p.set("page", String(page));
    Object.entries(overrides).forEach(([k, v]) => {
      if (v !== undefined && v !== "") p.set(k, v);
      else p.delete(k);
    });
    return `/admin/tenants?${p.toString()}`;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">
            Schools
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {total.toLocaleString("en-IN")} school{total !== 1 ? "s" : ""}{" "}
            registered on the platform
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/tenants/new">
            <Plus className="h-4 w-4 mr-2" />
            Add School
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Suspense fallback={null}>
        <TenantFilters />
      </Suspense>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School Name</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.map((t) => (
                <TableRow key={t.id} className="even:bg-muted/50">
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell>
                    <code className="text-xs font-mono text-muted-foreground">
                      {t.slug}
                    </code>
                  </TableCell>
                  <TableCell>
                    <TierBadge tier={t.subscriptionTier} />
                  </TableCell>
                  <TableCell className="text-right">
                    {t._count.students.toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={t.subscriptionStatus} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDate(t.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/admin/tenants/${t.id}`}>
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/admin/tenants/${t.id}/edit`}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {tenants.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="h-32">
                    <div className="flex flex-col items-center justify-center text-center">
                      <Building2 className="h-12 w-12 text-muted-foreground/50 mb-3" />
                      <p className="font-medium text-foreground">
                        No schools found
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {search || tier || status
                          ? "Try adjusting your filters"
                          : "Click \"Add School\" to register your first school"}
                      </p>
                      {!(search || tier || status) && (
                        <Button size="sm" className="mt-4" asChild>
                          <Link href="/admin/tenants/new">
                            <Plus className="h-4 w-4 mr-1" />
                            Add School
                          </Link>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * limit + 1}&ndash;
            {Math.min(page * limit, total)} of {total.toLocaleString("en-IN")}{" "}
            schools
          </p>
          <div className="flex gap-1.5">
            {page > 1 && (
              <Button variant="outline" size="sm" asChild>
                <Link href={buildUrl({ page: String(page - 1) })}>
                  Previous
                </Link>
              </Button>
            )}
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const n =
                totalPages <= 5
                  ? i + 1
                  : page <= 3
                    ? i + 1
                    : page >= totalPages - 2
                      ? totalPages - 4 + i
                      : page - 2 + i;
              return (
                <Button
                  key={n}
                  variant={n === page ? "default" : "outline"}
                  size="sm"
                  asChild
                >
                  <Link href={buildUrl({ page: String(n) })}>{n}</Link>
                </Button>
              );
            })}
            {page < totalPages && (
              <Button variant="outline" size="sm" asChild>
                <Link href={buildUrl({ page: String(page + 1) })}>Next</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TierBadge({ tier }: { tier: string }) {
  const map: Record<string, string> = {
    BASIC: "bg-zinc-100 text-zinc-700",
    STANDARD: "bg-blue-100 text-blue-800",
    PREMIUM: "bg-purple-100 text-purple-800",
    ENTERPRISE: "bg-amber-100 text-amber-800",
  };
  return (
    <Badge className={map[tier] ?? "bg-zinc-100 text-zinc-700"} variant="secondary">
      {tier}
    </Badge>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-800",
    TRIAL: "bg-amber-100 text-amber-800",
    PAST_DUE: "bg-orange-100 text-orange-800",
    SUSPENDED: "bg-red-100 text-red-800",
    CANCELLED: "bg-zinc-100 text-zinc-500",
  };
  return (
    <Badge className={map[status] ?? "bg-zinc-100 text-zinc-500"} variant="secondary">
      {status.replace("_", " ")}
    </Badge>
  );
}
