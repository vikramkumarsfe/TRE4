"use client";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Test } from "@/components/gsUtils";
import GsReport from "@/components/GsReport";
import GsPractice from "@/components/GsPractice";


export default function GsPage() {
  const [history, setHistory] = useState<Test[]>([]);
  const [report, setReport] = useState<Test | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/data/gsTests", { cache: "no-store" });
      if (res.ok) setHistory(await res.json());
    } catch {
      /* History can be loaded again on the next visit. */
    }
  }, []);
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <AppShell>
      <div className="mb-6">
        <div className="text-sm font-medium text-forest">Practice and review</div>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">General Studies section</h1>
        <p className="mb-0 mt-2 max-w-3xl text-sm leading-6 text-muted">
          Paste a question set as JSON, take it as a multiple choice test, then review your score and
          category-wise improvement suggestions.
        </p>
      </div>
      <GsPractice hidden={!!report} history={history} reloadHistory={loadHistory} onShowReport={setReport} />
      {report && <GsReport report={report} history={history} onBack={() => setReport(null)} />}
    </AppShell>
  );
}