import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles, Target, TrendingUp, XCircle } from 'lucide-react';
import api from '../api/client';

const RISK_BADGE = {
  STRONG: { label: 'Strong', cls: 'bg-emerald-100 text-emerald-700' },
  MODERATE: { label: 'Moderate', cls: 'bg-amber-100 text-amber-700' },
  AT_RISK: { label: 'At Risk', cls: 'bg-red-100 text-red-700' },
  NO_DATA: { label: 'No Marks Yet', cls: 'bg-slate-100 text-slate-600' },
};

const FEASIBILITY_STYLE = {
  ACHIEVED: { icon: CheckCircle2, cls: 'text-emerald-600 bg-emerald-50 border-emerald-200', label: 'Achieved' },
  ACHIEVABLE: { icon: Target, cls: 'text-indigo-700 bg-indigo-50 border-indigo-200', label: 'Achievable' },
  NOT_POSSIBLE: { icon: XCircle, cls: 'text-red-600 bg-red-50 border-red-200', label: 'Not Possible' },
};

export default function StudentAIPredictor() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/ai/student/predictor/')
      .then((res) => setData(res.data))
      .catch(() => setError('AI প্রেডিকশন লোড করতে সমস্যা হয়েছে।'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        AI বিশ্লেষণ তৈরি হচ্ছে...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || 'কোনো ডেটা পাওয়া যায়নি।'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* AI Overall Advice Banner */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-sm">
        <div className="flex items-center gap-2 text-indigo-100">
          <Sparkles className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">AI Performance Insights</span>
        </div>
        <p className="mt-2 text-lg font-semibold leading-snug">{data.overall_advice}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
            <p className="text-xs text-indigo-100">Projected CGPA</p>
            <p className="mt-1 text-2xl font-bold">{Number(data.projected_cgpa).toFixed(2)}</p>
          </div>
          <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
            <p className="text-xs text-indigo-100">At Risk Courses</p>
            <p className="mt-1 text-2xl font-bold">{data.at_risk_count}</p>
          </div>
          <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
            <p className="text-xs text-indigo-100">Strongest</p>
            <p className="mt-1 truncate text-lg font-bold">{data.strongest_course || '—'}</p>
          </div>
          <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
            <p className="text-xs text-indigo-100">Needs Focus</p>
            <p className="mt-1 truncate text-lg font-bold">{data.weakest_course || '—'}</p>
          </div>
        </div>
      </div>

      {/* Course-by-Course Breakdown */}
      {data.courses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          প্রেডিকশন দেখার জন্য আগে অন্তত একটি কোর্সে এনরোল করুন।
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {data.courses.map((course) => {
            const badge = RISK_BADGE[course.risk_level] || RISK_BADGE.NO_DATA;
            return (
              <div
                key={course.course_id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-indigo-600">{course.course_id}</span>
                      <h3 className="text-base font-semibold text-slate-900">{course.course_title}</h3>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Pace Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>Current Pace: <strong>{course.current_pace_pct}%</strong></span>
                      <span>
                        Projected: <strong>{course.projected_grade} ({course.projected_pct}%)</strong>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          course.risk_level === 'STRONG'
                            ? 'bg-emerald-500'
                            : course.risk_level === 'MODERATE'
                            ? 'bg-amber-500'
                            : course.risk_level === 'AT_RISK'
                            ? 'bg-red-500'
                            : 'bg-slate-300'
                        }`}
                        style={{ width: `${Math.min(100, course.current_pace_pct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Pre-final & Final summary */}
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span>Pre-Final: {course.pre_final_obtained} / {course.pre_final_max}</span>
                    {course.status === 'COMPLETED' ? (
                      <span className="font-semibold text-emerald-700">
                        Final Completed: {course.final_obtained} / {course.final_max}
                      </span>
                    ) : (
                      <span>Final Max: {course.final_max}</span>
                    )}
                  </div>

                  {/* AI Recommendation */}
                  <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                    {course.risk_level === 'AT_RISK' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                    ) : (
                      <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                    )}
                    <p>{course.recommendation}</p>
                  </div>
                </div>

                {/* Final Grade Target Table */}
                {course.status === 'IN_PROGRESS' && course.targets.length > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Final-এ কোন গ্রেডের জন্য কত মার্কস লাগবে
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {course.targets.map((t) => {
                        const style = FEASIBILITY_STYLE[t.feasibility] || FEASIBILITY_STYLE.ACHIEVABLE;
                        const Icon = style.icon;
                        return (
                          <div key={t.grade} className={`rounded-xl border p-2.5 text-xs ${style.cls}`}>
                            <div className="flex items-center justify-between font-bold">
                              <span>{t.grade}</span>
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <p className="mt-1 font-medium">
                              {t.feasibility === 'ACHIEVED'
                                ? 'Already safe!'
                                : `${t.needed_in_final} / ${t.max_final}`}
                            </p>
                            {t.feasibility !== 'ACHIEVED' && (
                              <p className="text-[11px] opacity-80">{t.needed_final_pct}% needed</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}