
import StudentAIChat from '../components/StudentAIChat';
import StudentAIPredictor from '../components/StudentAIPredictor';
import { useEffect, useState } from 'react';
import { Award, BookOpen, Calendar, CheckCircle2, ClipboardList, PlusCircle } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api/client';
import Navbar from '../components/Navbar';

const GRADE_STYLE = {
  'A+': 'bg-emerald-100 text-emerald-700',
  A: 'bg-emerald-50 text-emerald-700',
  'A-': 'bg-teal-50 text-teal-700',
  'B+': 'bg-sky-50 text-sky-700',
  B: 'bg-sky-50 text-sky-700',
  'B-': 'bg-indigo-50 text-indigo-700',
  'C+': 'bg-amber-50 text-amber-700',
  C: 'bg-amber-50 text-amber-700',
  D: 'bg-orange-50 text-orange-700',
  F: 'bg-red-100 text-red-700',
};

export default function StudentDashboard() {
  const [tab, setTab] = useState('marks');
  const [courseInfo, setCourseInfo] = useState({ total_credits: 0, max_credits: 21, courses: [] });
  const [availableCourses, setAvailableCourses] = useState([]);
  const [exams, setExams] = useState([]);
  const [results, setResults] = useState({ cgpa: 0, total_credits: 0, courses: [] });
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cRes, aRes, eRes, mRes] = await Promise.all([
        api.get('/academics/student/courses/'),
        api.get('/academics/student/available-courses/'),
        api.get('/academics/student/exams/'),
        api.get('/academics/student/marks/'),
      ]);
      setCourseInfo(cRes.data);
      setAvailableCourses(aRes.data);
      setExams(eRes.data);
      setResults(mRes.data);
    } catch {
      setMessage({ type: 'error', text: 'ডেটা লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleEnroll = async (courseId) => {
    setMessage({ type: '', text: '' });
    setEnrollingId(courseId);
    try {
      await api.post('/academics/student/enroll/', { course: courseId });
      setMessage({ type: 'success', text: `${courseId} কোর্সে সফলভাবে এনরোল হয়েছেন!` });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'এনরোল করতে সমস্যা হয়েছে।' });
    } finally {
      setEnrollingId(null);
    }
  };

  const chartData = results.courses.map((c) => ({
    name: c.course_id,
    percentage: c.percentage,
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-slate-900">Student Dashboard</h2>
          <p className="mt-1 text-sm text-slate-500">আপনার কোর্স, এক্সাম রুটিন, মার্কস ও CGPA দেখুন</p>
        </div>

        {message.text && (
          <div
            className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
              message.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">CGPA</span>
              <Award className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{Number(results.cgpa).toFixed(2)}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Enrolled Courses</span>
              <BookOpen className="h-5 w-5 text-sky-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{courseInfo.courses.length}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Credits</span>
              <ClipboardList className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {courseInfo.total_credits}
              <span className="text-base font-medium text-slate-400"> / {courseInfo.max_credits}</span>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Scheduled Exams</span>
              <Calendar className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{exams.length}</p>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: 'marks', label: 'Marks & Result' },
            { id: 'courses', label: 'Course Registration' },
            { id: 'exams', label: 'Exam Schedule' },
            { id: 'ai', label: 'AI Predictor' },
            { id: 'chat', label: 'AI Assistant' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            ডেটা লোড হচ্ছে...
          </div>
        ) : (
          <>
            {tab === 'marks' && (
              <div className="space-y-6">
                {chartData.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h3 className="mb-4 text-base font-semibold text-slate-800">Course Performance (%)</h3>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar dataKey="percentage" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Course</th>
                        <th className="px-4 py-3">Credit</th>
                        <th className="px-4 py-3">Q1</th>
                        <th className="px-4 py-3">Q2</th>
                        <th className="px-4 py-3">Q3</th>
                        <th className="px-4 py-3">Mid</th>
                        <th className="px-4 py-3">Final</th>
                        <th className="px-4 py-3">Total (%)</th>
                        <th className="px-4 py-3">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {results.courses.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                            এখনো কোনো কোর্সে এনরোল করা হয়নি।
                          </td>
                        </tr>
                      ) : (
                        results.courses.map((row) => (
                          <tr key={row.course_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-800">{row.course_id}</p>
                              <p className="text-xs text-slate-500">{row.course_title}</p>
                            </td>
                            <td className="px-4 py-3">{row.credit}</td>
                            <td className="px-4 py-3">{row.quiz1}</td>
                            <td className="px-4 py-3">{row.quiz2}</td>
                            <td className="px-4 py-3">{row.quiz3}</td>
                            <td className="px-4 py-3">{row.mid}</td>
                            <td className="px-4 py-3">{row.final}</td>
                            <td className="px-4 py-3 font-medium">
                              {row.total_obtained} / {row.total_possible} ({row.percentage}%)
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  GRADE_STYLE[row.letter_grade] || 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {row.letter_grade} ({row.grade_point.toFixed(2)})
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'courses' && (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {availableCourses.map((course) => (
                  <div
                    key={course.course_id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                          {course.course_id}
                        </span>
                        <span className="text-xs font-medium text-slate-500">{course.credit} Credit</span>
                      </div>
                      <h4 className="mt-3 text-base font-semibold text-slate-900">{course.course_title}</h4>
                      <p className="mt-1 text-xs text-slate-500">
                        Instructor: {course.instructor_name || 'TBA'}
                      </p>
                      <p className="text-xs text-slate-400">{course.department_name}</p>
                    </div>

                    <div className="mt-4">
                      {course.is_enrolled ? (
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" />
                          Enrolled
                        </div>
                      ) : (
                        <button
                          onClick={() => handleEnroll(course.course_id)}
                          disabled={enrollingId === course.course_id}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                        >
                          <PlusCircle className="h-4 w-4" />
                          {enrollingId === course.course_id ? 'Enrolling...' : 'Enroll'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'ai' && <StudentAIPredictor />}
            {tab === 'chat' && <StudentAIChat />}
            {tab === 'exams' && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Course</th>
                      <th className="px-4 py-3">Exam Type</th>
                      <th className="px-4 py-3">Semester</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {exams.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          এখনো কোনো এক্সাম শিডিউল করা হয়নি।
                        </td>
                      </tr>
                    ) : (
                      exams.map((exam) => (
                        <tr key={exam.exam_id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-800">{exam.course}</p>
                            <p className="text-xs text-slate-500">{exam.course_title}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                              {exam.exam_type}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {exam.semester} {exam.academic_year}
                          </td>
                          <td className="px-4 py-3 font-medium">{exam.exam_date}</td>
                          <td className="px-4 py-3 text-slate-600">
                            {exam.start_time.slice(0, 5)} – {exam.end_time.slice(0, 5)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
