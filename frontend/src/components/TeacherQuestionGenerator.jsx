import { useState } from 'react';
import { Check, Copy, Download, Sparkles } from 'lucide-react';
import api from '../api/client';

export default function TeacherQuestionGenerator({ courses }) {
  const [form, setForm] = useState({
    course: courses[0]?.course_id || '',
    topic: '',
    exam_type: 'Mid',
    difficulty: 'Medium',
    count: 5,
  });
  const [result, setResult] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!form.course || !form.topic.trim()) return;
    setError('');
    setGenerating(true);
    setCopied(false);
    try {
      const res = await api.post('/ai/teacher/generate-questions/', {
        ...form,
        topic: form.topic.trim(),
        count: Number(form.count),
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'প্রশ্ন তৈরি করতে সমস্যা হয়েছে।');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.questions) return;
    await navigator.clipboard.writeText(result.questions);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!result?.questions) return;
    const blob = new Blob([result.questions], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.course_id.replace(/\s+/g, '_')}_${result.exam_type}_Questions.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center gap-2 text-indigo-600">
          <Sparkles className="h-5 w-5" />
          <h3 className="text-base font-semibold text-slate-900">AI Question Generator</h3>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Course</label>
          <select
            required
            value={form.course}
            onChange={(e) => setForm({ ...form, course: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          >
            {courses.length === 0 && <option value="">No assigned courses</option>}
            {courses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.course_id} - {c.course_title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Topic / Syllabus</label>
          <textarea
            rows={3}
            required
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            placeholder="যেমন: Normalization, SQL Joins, Indexing & Transactions"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Exam Type</label>
            <select
              value={form.exam_type}
              onChange={(e) => setForm({ ...form, exam_type: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="Quiz1">Quiz1</option>
              <option value="Quiz2">Quiz2</option>
              <option value="Quiz3">Quiz3</option>
              <option value="Mid">Mid</option>
              <option value="Final">Final</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Difficulty</label>
            <select
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Number of Questions</label>
          <input
            type="number"
            min="1"
            max="15"
            required
            value={form.count}
            onChange={(e) => setForm({ ...form, count: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <button
          type="submit"
          disabled={generating || courses.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {generating ? 'Generating...' : 'Generate Questions'}
        </button>
      </form>

      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Generated Question Paper Draft</h3>
            {result && (
              <p className="text-[11px] text-slate-500">
                {result.mode === 'gemini' ? 'Powered by Gemini AI' : 'Smart Local Template Generator'} • Total Marks: {result.total_marks}
              </p>
            )}
          </div>
          {result && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download .txt
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 p-5">
          {!result ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-sm text-slate-400">
              বাম পাশে কোর্স ও টপিক লিখে &ldquo;Generate Questions&rdquo; বাটনে ক্লিক করুন
            </div>
          ) : (
            <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
              {result.questions}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
