"use client";

import { useRef } from "react";
import ReportsList from "./ReportsList";
import GenerateReportsDialog from "./GenerateReportsDialog";

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface PerformanceReportsClientProps {
  tenantId: string;
  schoolCode: string;
  role: string;
  classes: ClassOption[];
}

export default function PerformanceReportsClient({
  tenantId,
  schoolCode,
  role,
  classes,
}: PerformanceReportsClientProps) {
  const reportsListRef = useRef<{ refresh: () => void }>(null);

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Performance Reports</h1>
          <p className="text-sm text-gray-500 mt-1">
            AI-generated student performance reports based on marks and attendance data.
          </p>
        </div>
        {role === "TENANT_ADMIN" && (
          <GenerateReportsDialog
            tenantId={tenantId}
            classes={classes}
            onComplete={() => {
              // Trigger a re-render by forcing key change on the list
              // The list component auto-fetches on mount
              reportsListRef.current?.refresh();
            }}
          />
        )}
      </div>

      <ReportsList
        ref={reportsListRef}
        tenantId={tenantId}
        schoolCode={schoolCode}
        role={role}
        classes={classes}
      />
    </>
  );
}
