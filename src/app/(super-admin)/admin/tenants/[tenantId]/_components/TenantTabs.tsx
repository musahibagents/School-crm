"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Building2, GraduationCap, Users, GitBranch, IndianRupee } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

interface TenantTabsProps {
  tenantId: string;
  children: {
    overview: React.ReactNode;
    students: React.ReactNode;
    staff: React.ReactNode;
    branches: React.ReactNode;
    financials: React.ReactNode;
  };
}

const tabs = [
  { value: "overview", label: "Overview", icon: Building2 },
  { value: "students", label: "Students", icon: GraduationCap },
  { value: "staff", label: "Staff", icon: Users },
  { value: "branches", label: "Branches", icon: GitBranch },
  { value: "financials", label: "Financials", icon: IndianRupee },
] as const;

export default function TenantTabs({ tenantId, children }: TenantTabsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "overview";

  function onTabChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "overview") {
      params.delete("tab");
    } else {
      params.set("tab", value);
    }
    const qs = params.toString();
    router.push(`/admin/tenants/${tenantId}${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  return (
    <Tabs value={activeTab} onValueChange={onTabChange}>
      <TabsList className="w-full justify-start gap-1 bg-muted/50 p-1 h-auto flex-wrap">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="gap-1.5 data-[state=active]:bg-background"
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </TabsTrigger>
          );
        })}
      </TabsList>

      <TabsContent value="overview">{children.overview}</TabsContent>
      <TabsContent value="students">{children.students}</TabsContent>
      <TabsContent value="staff">{children.staff}</TabsContent>
      <TabsContent value="branches">{children.branches}</TabsContent>
      <TabsContent value="financials">{children.financials}</TabsContent>
    </Tabs>
  );
}
