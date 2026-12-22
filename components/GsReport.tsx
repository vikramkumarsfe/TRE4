"use client";
import { useState } from "react";
import { Button, Card, Empty, Progress, Segmented, Statistic, Tag } from "antd";
import { RotateCcw } from "lucide-react";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Test, accuracyOf, calculate, groupId, score, sortAttempts, statusOf } from "./gsUtils";

type Props = { report: Test; history: Test[]; onBack: () => void };

function totalsOf(test: Test) {
  return calculate(test).reduce(
    (a, r) => ({
      total: a.total + r.total,
      correct: a.correct + r.correct,
      incorrect: a.incorrect + r.incorrect,
      skipped: a.skipped + r.skipped,
      marks: a.marks + r.marks,
    }),
    { total: 0, correct: 0, incorrect: 0, skipped: 0, marks: 0 },
  );
}

export default function GsReport({ report, history, onBack }: Props) {
  const [reportTab, setReportTab] = useState(report.id || "");
  const [filter, setFilter] = useState<"all" | "correct" | "incorrect" | "skipped">("all");

  const attempts = sortAttempts(
    [
      ...history.filter((item) => groupId(item) === groupId(report)),
      ...(history.some((item) => item.id === report.id) ? [] : [report]),
    ].filter((item) => item.finishedAt),
  ).map((item, i) => ({ ...item, attemptNumber: item.attemptNumber ?? i + 1 }));
  const activeReport = attempts.find((item) => item.id === reportTab) || attempts[attempts.length - 1] || report;
  const results = calculate(activeReport);
  const totals = totalsOf(activeReport);
  const byTotal = [...results].sort((a, b) => b.total - a.total);
  const distributionData = byTotal.map((r) => ({
    name: r.category,
    percent: totals.total ? Math.round((r.total / totals.total) * 1000) / 10 : 0,
  }));
  const breakdownData = byTotal.map((r) => ({ name: r.category, Correct: r.correct, Incorrect: r.incorrect, Skipped: r.skipped }));
  const filteredQuestions = activeReport.questions
    .map((q, i) => ({ q, i, status: statusOf(q, activeReport.answers) }))
    .filter((x) => filter === "all" || x.status === filter);
  const categories = [...new Set(attempts.flatMap((item) => calculate(item).map((row) => row.category)))].sort();

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e5ece7] bg-gradient-to-r from-[#edf7f0] via-white to-[#fffaf1] p-5 shadow-soft">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Tag color="green">{attempts.length} {attempts.length === 1 ? "attempt" : "attempts"}</Tag>
            <span className="text-xs font-medium text-muted">
              {activeReport.attemptNumber ? "Viewing attempt " + activeReport.attemptNumber : "Assessment report"}
            </span>
          </div>
          <h2 className="mb-1 text-2xl font-semibold">{report.name}</h2>
          <p className="mb-0 text-sm text-muted">Review answers, track category progress, and compare your attempts.</p>
        </div>
        <Button icon={<RotateCcw size={15} />} onClick={onBack}>Back to tests</Button>
      </div>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#e8ede9] pb-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[.1em] text-muted">Assessment history</div>
          <p className="mb-0 mt-1 text-sm text-muted">Select an attempt or compare performance.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {attempts.map((item) => (
            <Button key={item.id} type={reportTab === item.id ? "primary" : "default"} onClick={() => setReportTab(item.id || "")}>
              Attempt {item.attemptNumber}
            </Button>
          ))}
          <Button type={reportTab === "comparison" ? "primary" : "default"} onClick={() => setReportTab("comparison")}>
            Compare attempts
          </Button>
        </div>
      </div>

      {reportTab === "comparison" ? (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {attempts.map((item) => {
              const t = totalsOf(item);
              const accuracy = accuracyOf(t.correct, t.incorrect);
              return (
                <Card key={item.id} className="rounded-2xl border-0 shadow-soft">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Attempt {item.attemptNumber}</span>
                    <span className="text-xs text-muted">
                      {item.finishedAt ? new Date(item.finishedAt).toLocaleDateString() : ""}
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-semibold text-forest">
                    {score(item).toFixed(2)} <span className="text-sm font-medium text-muted">marks</span>
                  </div>
                  <Progress className="mb-0 mt-2" percent={accuracy} showInfo={false} strokeColor="#286448" />
                  <div className="mt-1 text-xs text-muted">
                    {accuracy}% accuracy · {t.correct} correct · {t.incorrect} incorrect
                  </div>
                </Card>
              );
            })}
          </div>
          <Card className="overflow-x-auto rounded-2xl">
            <h3 className="mb-4 text-lg font-semibold">Attempt comparison</h3>
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e8ede9] text-muted">
                  <th className="p-3">Category</th>
                  {attempts.map((item) => (
                    <th key={item.id} className="p-3">Attempt {item.attemptNumber}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category} className="border-b border-[#eef1ee]">
                    <th className="p-3 font-medium">{category}</th>
                    {attempts.map((item) => {
                      const row = calculate(item).find((x) => x.category === category);
                      return (
                        <td key={item.id} className="p-3">
                          {row
                            ? row.marks.toFixed(2) + " marks / " + row.accuracy + "% / " + row.correct + " of " + row.total + " correct"
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="bg-paper font-semibold">
                  <th className="p-3">Overall</th>
                  {attempts.map((item) => {
                    const t = totalsOf(item);
                    return (
                      <td key={item.id} className="p-3">
                        {t.marks.toFixed(2)} marks / {t.total ? Math.round((t.correct / t.total) * 100) : 0}% / {t.correct} of {t.total} correct
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </Card>
        </>
      ) : (
        <>
          <Card className="mb-5 rounded-2xl border-0 bg-gradient-to-r from-[#edf7f0] to-white shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[.1em] text-forest">
                  Attempt {activeReport.attemptNumber ?? 1} result
                </div>
                <div className="mt-1 text-sm text-muted">
                  {activeReport.finishedAt ? new Date(activeReport.finishedAt).toLocaleString() : ""} ·{" "}
                  {activeReport.questions.length} questions
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-semibold text-forest">
                  {totals.marks.toFixed(2)} <span className="text-sm font-medium text-muted">marks</span>
                </div>
                <div className="text-xs text-muted">
                  {accuracyOf(totals.correct, totals.incorrect)}% accuracy on attempted questions
                </div>
              </div>
            </div>
          </Card>

          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Marks", totals.marks.toFixed(2)],
              ["Correct", totals.correct],
              ["Incorrect", totals.incorrect],
              ["Unattempted", totals.skipped],
            ].map(([label, value]) => (
              <Card key={label} className="rounded-2xl">
                <Statistic title={label} value={value} />
              </Card>
            ))}
          </div>

          <div className="mb-5 grid gap-5 lg:grid-cols-2">
            <Card className="mb-5 rounded-2xl">
              <h3 className="mb-1 text-lg font-semibold">Topic distribution</h3>
              <p className="mb-4 text-sm text-muted">Har topic se kitne % questions aaye ({totals.total} total)</p>
              <div style={{ width: "100%", height: Math.max(280, distributionData.length * 32) }}>
                <ResponsiveContainer>
                  <BarChart data={distributionData} layout="vertical" margin={{ left: 0, right: 48, top: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" unit="%" tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} interval={0} />
                    <Tooltip formatter={(v: number, name: string) => (name === "percent" ? v + "%" : v)} />
                    <Bar dataKey="percent" fill="#286448" radius={[0, 6, 6, 0]} barSize={16}>
                      <LabelList dataKey="percent" position="right" formatter={(v: number) => v + "%"} style={{ fontSize: 12, fill: "#6b7280" }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="mb-5 rounded-2xl">
              <h3 className="mb-1 text-lg font-semibold">Performance by category</h3>
              <p className="mb-4 text-sm text-muted">Sahi, galat aur chhode hue questions</p>
              <div style={{ width: "100%", height: Math.max(280, breakdownData.length * 36) }}>
                <ResponsiveContainer>
                  <BarChart data={breakdownData} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} interval={0} />
                    <Tooltip />
                    <Legend verticalAlign="top" height={32} />
                    <Bar dataKey="Correct" stackId="a" fill="#286448" barSize={16} />
                    <Bar dataKey="Incorrect" stackId="a" fill="#c4524a" barSize={16} />
                    <Bar dataKey="Skipped" stackId="a" fill="#c9cfca" barSize={16} radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card className="mb-5 rounded-2xl">
            <h3 className="mb-4 text-lg font-semibold">Category-wise performance</h3>
            <div className="space-y-4">
              {results.map((r) => (
                <div key={r.category} className="rounded-xl border border-[#e8ede9] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold">{r.category}</div>
                    <Tag color={r.accuracy >= 70 ? "green" : r.accuracy >= 40 ? "orange" : "red"}>{r.accuracy}% accuracy</Tag>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-muted sm:grid-cols-5">
                    <span>{r.correct} correct</span>
                    <span>{r.incorrect} incorrect</span>
                    <span>{r.skipped} skipped</span>
                    <span>{r.marks.toFixed(2)} marks</span>
                    <span>{r.total} questions</span>
                  </div>
                  <Progress className="mt-2" percent={r.accuracy} showInfo={false} strokeColor={r.accuracy >= 70 ? "#286448" : "#d58a37"} />
                  <p className="mb-0 mt-2 text-sm leading-6">
                    {r.incorrect + r.skipped === 0
                      ? "Keep this category strong with short revision sessions and mixed practice."
                      : "Prioritize " + r.category + ": review " + r.incorrect + " incorrect and " + r.skipped +
                        " skipped questions, then solve a focused set of " + Math.max(5, r.incorrect + r.skipped) + " questions."}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="rounded-2xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="mb-0 text-lg font-semibold">Question-wise analysis</h3>
              <Segmented
                value={filter}
                onChange={(v) => setFilter(v as typeof filter)}
                options={[
                  { label: "All (" + activeReport.questions.length + ")", value: "all" },
                  { label: "Correct (" + totals.correct + ")", value: "correct" },
                  { label: "Incorrect (" + totals.incorrect + ")", value: "incorrect" },
                  { label: "Not attempted (" + totals.skipped + ")", value: "skipped" },
                ]}
              />
            </div>
            {filteredQuestions.length ? (
              <div className="space-y-3">
                {filteredQuestions.map(({ q, i, status }) => {
                  const answer = activeReport.answers?.[String(q.id)];
                  const selected = answer ? answer + ". " + (q.options[answer] ?? "") : "Not attempted";
                  const correctAnswer = q.answer_text || String(q.correct_answer) + ". " + (q.options[String(q.correct_answer)] ?? "");
                  return (
                    <div key={String(q.id) + "-" + i} className="rounded-xl border border-[#e8ede9] p-4">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <Tag>{q.category}</Tag>
                        <Tag color={status === "skipped" ? "default" : status === "correct" ? "green" : "red"}>
                          {status === "skipped" ? "Skipped" : status === "correct" ? "Correct (+1)" : "Incorrect (-1/3)"}
                        </Tag>
                      </div>
                      <h4 className="mb-3 font-semibold leading-6">{i + 1}. {q.question}</h4>
                      <p className="mb-1 text-sm"><span className="font-medium">Your answer: </span>{selected}</p>
                      <p className="mb-1 text-sm"><span className="font-medium">Correct answer: </span>{correctAnswer}</p>
                      {q.answer_text && (
                        <p className="mb-0 mt-2 text-sm leading-6 text-muted">
                          <span className="font-medium">Answer note: </span>{q.answer_text}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No questions in this filter." />
            )}
          </Card>
        </>
      )}
    </>
  );
}