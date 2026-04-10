"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { List, User } from "lucide-react";

interface Props {
  classListView: ReactNode;
  detailView: ReactNode;
}

export default function ReportCardTabs({ classListView, detailView }: Props) {
  const [activeTab, setActiveTab] = useState<"list" | "detail">("detail");

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-muted p-1 rounded-lg w-fit print:hidden">
        <button
          onClick={() => setActiveTab("detail")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors",
            activeTab === "detail"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <User className="h-4 w-4" />
          Student Detail
        </button>
        <button
          onClick={() => setActiveTab("list")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors",
            activeTab === "list"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <List className="h-4 w-4" />
          Class Summary
        </button>
      </div>

      {activeTab === "list" ? classListView : detailView}
    </div>
  );
}
