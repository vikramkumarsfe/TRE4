"use client";
import { useEffect, useState } from "react";
import { Button, Card, Empty, Input, InputNumber, Progress, Radio, Tag, message } from "antd";
import { ChevronLeft, ClipboardPaste, Eye, RotateCcw, Trophy } from "lucide-react";
import { Test, groupId, normalizeTest, score, sortAttempts } from "./gsUtils";

type Props = {
  hidden: boolean;
  history: Test[];
  reloadHistory: () => Promise<void>;
  onShowReport: (test: Test) => void;
};

export default function GsPractice({ hidden, history, reloadHistory, onShowReport }: Props) {
  const [raw, setRaw] = useState("");
  const [test, setTest] = useState<Test | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [msg, holder] = message.useMessage();
  const [minutes, setMinutes] = useState<number | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null); // seconds

  // Count down from a fixed end time, so the timer does not drift
  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setTimeLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [endsAt]);

  // Submit automatically when time is up
  useEffect(() => {
    if (!endsAt || timeLeft !== 0 || loading) return;
    setEndsAt(null);
    msg.warning("Time is up. Submitting your test.");
    finish();
  }, [endsAt, timeLeft, loading]);

  const current = test?.questions[index];
  const groups = Array.from(
    history
      .filter((item) => item.finishedAt)
      .reduce((map, item) => {
        const key = groupId(item);
        map.set(key, [...(map.get(key) || []), item]);
        return map;
      }, new Map<string, Test[]>())
      .entries(),
  ).map(([key, items]) => ({ key, attempts: sortAttempts(items) }));

  function parse() {
    try {
      const parsed = normalizeTest(JSON.parse(raw));
      setTest(parsed);
      setAnswers({});
      setIndex(0);
      msg.success(parsed.questions.length + " questions are ready.");
    } catch (error) {
      msg.error(error instanceof Error ? error.message : "Could not read this JSON.");
    }
  }

  async function start() {
    if (!test) return;
    setLoading(true);
    try {
      const { id: _id, ...payload } = test;
      const res = await fetch("/api/data/gsTests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, answers: {}, finishedAt: "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save test.");
      setTest({ ...test, id: data.id });
      setTimeLeft(minutes ? minutes * 60 : null);
      setEndsAt(minutes ? Date.now() + minutes * 60_000 : null);
    } catch (error) {
      msg.error(error instanceof Error ? error.message : "Could not start test.");
    } finally {
      setLoading(false);
    }
  }

  async function finish() {
    if (!test?.id) return;
    setLoading(true);
    try {
      const finishedAt = new Date().toISOString();
      const res = await fetch("/api/data/gsTests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: test.id, answers, finishedAt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save report.");
      onShowReport({ ...test, answers, finishedAt });
      setTest(null);
      setEndsAt(null);
      setTimeLeft(null);
      await reloadHistory();
    } catch (error) {
      msg.error(error instanceof Error ? error.message : "Could not save report.");
    } finally {
      setLoading(false);
    }
  }

  function saveNext() {
    if (!test) return;
    if (index < test.questions.length - 1) setIndex(index + 1);
    else finish();
  }

  function reattempt(item: Test, items: Test[]) {
    const { id: _id, answers: _answers, finishedAt: _finished, ...source } = item;
    setAnswers({});
    setIndex(0);
    setTest({ ...source, attemptGroupId: groupId(item), attemptNumber: items.length + 1 });
  }

  if (hidden) return <>{holder}</>;

  return (
    <>
      {holder}
      {test && !test.id && (
        <Card className="mb-5 rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="mb-1 text-lg font-semibold">{test.name}</h2>
              <p className="mb-0 text-sm text-muted">
                {test.questions.length} questions
                {test.attemptNumber ? " · Attempt " + test.attemptNumber : ""}
                {test.date ? " · " + test.date : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <InputNumber
                min={1}
                max={600}
                precision={0}
                value={minutes}
                onChange={setMinutes}
                placeholder="No limit"
                addonBefore="Timer"
                addonAfter="min"
                style={{ width: 220 }}
              />
              <Button type="primary" loading={loading} onClick={start}>Start assessment</Button>
            </div>
          </div>
        </Card>
      )}

      {test?.id && current && (
        <Card className="rounded-2xl">
          <div className="mb-5 flex items-center justify-between">
            <div className="text-sm text-muted">Question {index + 1} of {test.questions.length}</div>
            <div className="flex items-center gap-2">
              {timeLeft !== null && (
                <Tag color={timeLeft <= 60 ? "red" : "blue"} className="tabular-nums">
                  {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")} left
                </Tag>
              )}
              <Tag color="green">{current.category}</Tag>
            </div>
          </div>
          <Progress
            percent={Math.round(((index + 1) / test.questions.length) * 100)}
            showInfo={false}
            strokeColor="#286448"
          />
          <h2 className="mb-5 mt-6 text-xl font-semibold leading-relaxed">{current.question}</h2>
          <Radio.Group
            disabled={timeLeft === 0}
            value={answers[String(current.id)]}
            onChange={(e) => setAnswers((prev) => ({ ...prev, [String(current.id)]: e.target.value }))}
            className="w-full"
          >
            <div className="space-y-3">
              {Object.entries(current.options).map(([key, value]) => (
                <Radio key={key} value={key} className="!flex w-full items-start rounded-xl border border-[#e8ede9] p-4">
                  <span className="font-semibold">{key}.</span> {value}
                </Radio>
              ))}
            </div>
          </Radio.Group>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
            <Button icon={<ChevronLeft size={15} />} disabled={index === 0 || loading} onClick={() => setIndex(index - 1)}>
              Previous
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button danger loading={loading} onClick={finish}>Final Assessment</Button>
              <Button type="primary" loading={loading} onClick={saveNext}>
                {index === test.questions.length - 1 ? "Save & View Report" : "Save & Next"}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {!test && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.85fr)]">
          <Card className="rounded-2xl border-0 shadow-soft">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-forest">
                <ClipboardPaste size={19} />
              </span>
              <div>
                <div className="text-xs font-semibold uppercase tracking-[.12em] text-forest">Create a practice test</div>
                <h2 className="mb-0 mt-0.5 text-lg font-semibold">Import question JSON</h2>
              </div>
            </div>
            <p className="text-sm leading-6 text-muted">
              Paste your exam questions with answer keys and categories. You can review results after submitting.
            </p>
            <Input.TextArea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={'{"exam":"GS practice","questions":[{"id":1,"question":"Question text?","options":{"A":"Option 1","B":"Option 2"},"correct_answer":"A","category":"History"}]}'}
              autoSize={{ minRows: 12, maxRows: 22 }}
              className="font-mono text-xs"
            />
            <Button type="primary" className="mt-4" icon={<ClipboardPaste size={15} />} onClick={parse}>
              Load questions
            </Button>
          </Card>

          <Card className="rounded-2xl border-0 shadow-soft">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff4df] text-[#a86f19]">
                <Trophy size={19} />
              </span>
              <div>
                <div className="text-xs font-semibold uppercase tracking-[.12em] text-muted">Your saved results</div>
                <h2 className="mb-0 mt-0.5 text-lg font-semibold">Past assessments</h2>
              </div>
            </div>
            {groups.length ? (
              <div className="space-y-4">
                {groups.map(({ key, attempts: items }) => {
                  const latest = items[items.length - 1];
                  return (
                    <div key={key} className="overflow-hidden rounded-xl border border-[#e8ede9] bg-white">
                      <div className="bg-gradient-to-br from-[#f0f7f2] to-white p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Tag color="green">{items.length} {items.length === 1 ? "attempt" : "attempts"}</Tag>
                            <h3 className="mb-1 mt-2 truncate text-base font-semibold" title={latest.name}>{latest.name}</h3>
                            <div className="text-xs text-muted">
                              Latest score · {score(latest).toFixed(2)} marks ·{" "}
                              {latest.finishedAt ? new Date(latest.finishedAt).toLocaleDateString() : ""}
                            </div>
                          </div>
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-forest shadow-sm">
                            <Trophy size={18} />
                          </span>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button type="primary" size="small" icon={<Eye size={14} />} onClick={() => onShowReport(latest)}>
                            View Result
                          </Button>
                          <Button size="small" icon={<RotateCcw size={14} />} onClick={() => reattempt(latest, items)}>
                            Attempt Again
                          </Button>
                        </div>
                      </div>
                      <div className="border-t border-[#edf0ed] px-4 py-3">
                        <div className="mb-1 text-[11px] font-semibold uppercase tracking-[.1em] text-muted">Attempt history</div>
                        <div className="space-y-1">
                          {items.map((item, i) => (
                            <button
                              key={item.id}
                              onClick={() => onShowReport(item)}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm transition hover:bg-paper"
                            >
                              <span>
                                <span className="font-medium text-ink">Attempt {item.attemptNumber ?? i + 1}</span>
                                <span className="ml-2 text-xs text-muted">
                                  {item.finishedAt ? new Date(item.finishedAt).toLocaleDateString() : ""}
                                </span>
                              </span>
                              <span className="font-medium text-forest">{score(item).toFixed(2)} marks</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Your completed assessments will show up here." />
            )}
          </Card>
        </div>
      )}
    </>
  );
}