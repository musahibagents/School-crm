"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { useParams } from "next/navigation";
import Link from "next/link";

interface QuestionPaper {
  id: string;
  title: string;
  content: string;
  status: string;
  aiPrompt: string | null;
  createdAt: string;
  subject: { id: string; name: string; code: string; class: { name: string } };
  exam: { id: string; name: string; examType: string };
  createdBy: { name: string } | null;
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-600",
  SUBMITTED_FOR_REVIEW: "bg-yellow-100 text-yellow-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

export default function QuestionPaperHistoryPage() {
  const params = useParams();
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/v1/question-papers");
      if (res.ok) {
        const d = await res.json() as { papers: QuestionPaper[] };
        setPapers(d.papers);
      }
      setLoading(false);
    })();
  }, []);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Question Papers</h1>
          <p className="text-sm text-gray-500 mt-1">Previously generated question papers</p>
        </div>
        <Link
          href={`/schools/${params.schoolCode}/ai/question-paper`}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          + Generate New
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="bg-white border rounded-xl p-4 animate-pulse h-20" />)}</div>
      ) : papers.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No question papers generated yet</p>
          <p className="text-sm mt-1">Use the AI generator to create your first paper</p>
        </div>
      ) : (
        <div className="space-y-3">
          {papers.map((paper) => (
            <div key={paper.id} className="bg-white border rounded-xl overflow-hidden">
              <div
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50"
                onClick={() => setExpandedId(expandedId === paper.id ? null : paper.id)}
              >
                <div>
                  <p className="font-medium text-foreground">{paper.title}</p>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {paper.subject.class.name} &middot; {paper.subject.name} ({paper.subject.code}) &middot; {paper.exam.name}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[paper.status] ?? "bg-gray-100 text-gray-600"}`}>
                    {paper.status.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs text-gray-400">{format(new Date(paper.createdAt), "d MMM yyyy")}</span>
                  <svg className={`w-4 h-4 text-gray-400 transition-transform ${expandedId === paper.id ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
              {expandedId === paper.id && (
                <div className="border-t p-4">
                  {paper.createdBy && <p className="text-xs text-gray-400 mb-2">Created by {paper.createdBy.name}</p>}
                  <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700 whitespace-pre-wrap max-h-96 overflow-y-auto font-mono">{paper.content}</div>
                  {paper.aiPrompt && (
                    <details className="mt-3">
                      <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600">View AI Prompt</summary>
                      <div className="mt-2 bg-purple-50 rounded-lg p-3 text-xs text-purple-700 whitespace-pre-wrap">{paper.aiPrompt}</div>
                    </details>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
