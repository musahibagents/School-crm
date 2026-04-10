"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Building2,
  GraduationCap,
  GitBranch,
  Bell,
} from "lucide-react";
import { SchoolProfileTab } from "./SchoolProfileTab";
import { AcademicConfigTab } from "./AcademicConfigTab";
import { BranchManagementTab } from "./BranchManagementTab";
import { NotificationsTab } from "./NotificationsTab";

export interface TenantData {
  id: string;
  name: string;
  slug: string;
  schoolCode: string;
  logo: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstin: string | null;
  subscriptionTier: string;
  subscriptionStatus: string;
  subscriptionExpiresAt: string | null;
  maxStudents: number;
  createdAt: string;
}

export interface AcademicYearData {
  id: string;
  tenantId: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  createdAt: string;
  _count: { classes: number; exams: number };
}

export interface BranchData {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  principalName: string | null;
  isMainBranch: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { students: number; staff: number; classes: number };
}

interface SettingsTabsProps {
  tenant: TenantData;
  academicYears: AcademicYearData[];
  branches: BranchData[];
  schoolCode: string;
}

export function SettingsTabs({
  tenant,
  academicYears,
  branches,
  schoolCode,
}: SettingsTabsProps) {
  return (
    <Tabs defaultValue="profile" className="space-y-6">
      <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:inline-flex">
        <TabsTrigger value="profile" className="gap-2">
          <Building2 className="h-4 w-4" />
          <span className="hidden sm:inline">School Profile</span>
          <span className="sm:hidden">Profile</span>
        </TabsTrigger>
        <TabsTrigger value="academic" className="gap-2">
          <GraduationCap className="h-4 w-4" />
          <span className="hidden sm:inline">Academic</span>
          <span className="sm:hidden">Academic</span>
        </TabsTrigger>
        <TabsTrigger value="branches" className="gap-2">
          <GitBranch className="h-4 w-4" />
          <span className="hidden sm:inline">Branches</span>
          <span className="sm:hidden">Branches</span>
        </TabsTrigger>
        <TabsTrigger value="notifications" className="gap-2">
          <Bell className="h-4 w-4" />
          <span className="hidden sm:inline">Notifications</span>
          <span className="sm:hidden">Alerts</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="profile">
        <SchoolProfileTab tenant={tenant} />
      </TabsContent>

      <TabsContent value="academic">
        <AcademicConfigTab academicYears={academicYears} />
      </TabsContent>

      <TabsContent value="branches">
        <BranchManagementTab branches={branches} />
      </TabsContent>

      <TabsContent value="notifications">
        <NotificationsTab />
      </TabsContent>
    </Tabs>
  );
}
