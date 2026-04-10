"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getInitials, formatDate } from "@/lib/utils";

interface Report {
  id: string;
  period: string;
  reportType: string;
  content: string;
  generatedAt: string;
  aiGenerated: boolean;
}

interface Child {
  id: string;
  name: string;
  className: string;
  sectionName: string;
}

interface ParentReportCardProps {
  child: Child;
  reports: Report[];
  schoolCode: string;
}

export default function ParentReportCard({ child, reports, schoolCode }: ParentReportCardProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    reports.length > 0 ? reports[0].id : null
  );

  const latestReport = reports[0] ?? null;
  const historicalReports = reports.slice(1);

  return (
    <Card className="overflow-hidden">
      {/* Child Header */}
      <div className="p-6 border-b border-border bg-muted/50">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
            {getInitials(child.name)}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">{child.name}</h2>
            <p className="text-sm text-muted-foreground">
              {child.className}
              {child.sectionName ? ` - ${child.sectionName}` : ""}
            </p>
          </div>
        </div>
      </div>

      {reports.length === 0 ? (
        <CardContent className="p-8 text-center">
          <p className="text-sm text-muted-foreground">
            No performance reports available yet.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Reports will appear here once shared by the school.
          </p>
        </CardContent>
      ) : (
        <div className="divide-y divide-border">
          {/* Latest Report */}
          {latestReport && (
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-foreground">
                      {latestReport.period}
                    </h3>
                    <Badge className="bg-green-100 text-green-800">Latest</Badge>
                    <Badge variant="outline">
                      {latestReport.reportType === "STUDENT_WEEKLY" ? "Weekly" : "Monthly"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Generated {formatDate(latestReport.generatedAt)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setExpandedId(expandedId === latestReport.id ? null : latestReport.id)
                  }
                >
                  {expandedId === latestReport.id ? "Collapse" : "Read Report"}
                </Button>
              </div>

              {expandedId === latestReport.id && (
                <div className="bg-muted rounded-lg p-5 border border-border mt-3">
                  {latestReport.content.split("\n").map((paragraph, idx) => {
                    const trimmed = paragraph.trim();
                    if (!trimmed) return null;
                    return (
                      <p key={idx} className="text-sm text-foreground leading-relaxed mb-3 last:mb-0">
                        {trimmed}
                      </p>
                    );
                  })}
                </div>
              )}
            </CardContent>
          )}

          {/* Historical Reports */}
          {historicalReports.length > 0 && (
            <CardContent className="p-6">
              <h3 className="text-sm font-semibold text-foreground mb-3">Previous Reports</h3>
              <div className="space-y-2">
                {historicalReports.map((report) => (
                  <div key={report.id}>
                    <div className="flex items-center justify-between p-3 rounded-lg hover:bg-muted transition-colors">
                      <div>
                        <p className="text-sm font-medium text-foreground">{report.period}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(report.generatedAt)} —{" "}
                          {report.reportType === "STUDENT_WEEKLY" ? "Weekly" : "Monthly"}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setExpandedId(expandedId === report.id ? null : report.id)
                        }
                      >
                        {expandedId === report.id ? "Collapse" : "Read"}
                      </Button>
                    </div>

                    {expandedId === report.id && (
                      <div className="bg-muted rounded-lg p-5 border border-border mx-3 mb-2">
                        {report.content.split("\n").map((paragraph, idx) => {
                          const trimmed = paragraph.trim();
                          if (!trimmed) return null;
                          return (
                            <p key={idx} className="text-sm text-foreground leading-relaxed mb-3 last:mb-0">
                              {trimmed}
                            </p>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </div>
      )}
    </Card>
  );
}
