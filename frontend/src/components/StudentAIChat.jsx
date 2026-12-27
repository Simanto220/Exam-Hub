import { useState } from 'react';
import { Bot, Send, Sparkles, User } from 'lucide-react';
import api from '../api/client';

const QUICK_QUESTIONS = [
  'আমার এক্সাম রুটিন দেখাও',
  'কোন কোর্সে আমার ফোকাস দরকার?',
  'আমার Projected CGPA কত?',
  'A+ পেতে Final-এ কত মার্কস লাগবে?',
];

export default function StudentAIChat() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      mode: 'local',
      text: 'হ্যালো! আমি Exam Hub AI Study Assistant। আপনার কোর্স, এক্সাম রুটিন, মার্কস বা গ্রেড টার্গেট নিয়ে যেকোনো প্রশ্ন করুন।',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const sendQuestion = async (text) => {
    const q = text.trim();
    if (!q || sending) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setSending(true);
    try {
      const res = await api.post('/ai/student/chat/', { question: q });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.data.reply, mode: res.data.mode },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'দুঃখিত, উত্তর আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', mode: 'error' },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-[560px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">AI Study Assistant</h3>
            <p className="text-[11px] text-indigo-100">আপনার আসল ডাটাবেজ ডেটা থেকে উত্তর দেয়</p>
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50 p-5">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                m.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-indigo-600'
              }`}
            >
              {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </div>
            <div
              className={`max-w-[80%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                m.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-800'
              }`}
            >
              {m.text}
              {m.role === 'assistant' && m.mode && m.mode !== 'error' && (
                <p className="mt-1.5 text-[10px] font-medium text-slate-400">
                  {m.mode === 'gemini' ? 'Powered by Gemini AI' : 'Smart Local Assistant'}
                </p>
              )}
            </div>
          </div>
        ))}
        {sending && <div className="text-xs text-slate-500">AI ভাবছে...</div>}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-white px-4 py-2.5">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => sendQuestion(q)}
            disabled={sending}
            className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="আপনার প্রশ্ন লিখুন..."
          className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
