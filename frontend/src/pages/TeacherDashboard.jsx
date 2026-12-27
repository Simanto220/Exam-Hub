import { useEffect, useState } from 'react';
import { BookOpen, Calendar, ClipboardEdit, Save, Users } from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/Navbar';
import TeacherQuestionGenerator from '../components/TeacherQuestionGenerator';

const INITIAL_EXAM_FORM = {
  course: '',
  academic_year: String(new Date().getFullYear()),
  semester: 'Winter',
  exam_type: 'Quiz1',
  exam_date: '',
  start_time: '10:00',
  end_time: '11:00',
};

function getMaxMarks(exam) {
  if (!exam) return 0;
  const credit = exam.credit || 3;
  if (['Quiz1', 'Quiz2', 'Quiz3'].includes(exam.exam_type)) return 5 * credit;
  if (exam.exam_type === 'Mid') return 25 * credit;
  if (exam.exam_type === 'Final') return 60 * credit;
  return 0;
}

export default function TeacherDashboard() {
  const [tab, setTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [exams, setExams] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseStudents, setCourseStudents] = useState([]);
  const [examForm, setExamForm] = useState(INITIAL_EXAM_FORM);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [examStudents, setExamStudents] = useState([]);
  const [markInputs, setMarkInputs] = useState({});
  const [savingStudentId, setSavingStudentId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  const loadBase = async () => {
    setLoading(true);
    try {
      const [cRes, eRes] = await Promise.all([
        api.get('/academics/teacher/courses/'),
        api.get('/academics/teacher/exams/'),
      ]);
      setCourses(cRes.data);
      setExams(eRes.data);
      if (cRes.data.length > 0 && !selectedCourseId) {
        setSelectedCourseId(cRes.data[0].course_id);
        setExamForm((prev) => ({ ...prev, course: prev.course || cRes.data[0].course_id }));
      }
      if (eRes.data.length > 0 && !selectedExamId) {
        setSelectedExamId(String(eRes.data[0].exam_id));
      }
    } catch {
      setMessage({ type: 'error', text: 'ডেটা লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBase();
  }, []);

  useEffect(() => {
    if (!selectedCourseId) return;
    api
      .get(`/academics/teacher/courses/${encodeURIComponent(selectedCourseId)}/students/`)
      .then((res) => setCourseStudents(res.data.students))
      .catch(() => setCourseStudents([]));
  }, [selectedCourseId]);

  useEffect(() => {
    if (!selectedExamId || exams.length === 0) return;
    const exam = exams.find((e) => String(e.exam_id) === String(selectedExamId));
    if (!exam) return;

    Promise.all([
      api.get(`/academics/teacher/courses/${encodeURIComponent(exam.course)}/students/`),
      api.get(`/academics/teacher/marks/?exam_id=${exam.exam_id}`),
    ])
      .then(([sRes, mRes]) => {
        setExamStudents(sRes.data.students);
        const existing = {};
        mRes.data.forEach((m) => {
          existing[m.student] = String(m.marks_obtained);
        });
        setMarkInputs(existing);
      })
      .catch(() => {
        setExamStudents([]);
        setMarkInputs({});
      });
  }, [selectedExamId, exams]);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      const res = await api.post('/academics/teacher/exams/', examForm);
      setMessage({ type: 'success', text: `এক্সাম শিডিউল তৈরি হয়েছে! (Exam ID: ${res.data.exam_id})` });
      setExamForm({ ...INITIAL_EXAM_FORM, course: examForm.course });
      await loadBase();
      setSelectedExamId(String(res.data.exam_id));
    } catch (err) {
      const data = err.response?.data;
      const errText =
        data?.detail ||
        data?.end_time?.[0] ||
        data?.non_field_errors?.[0] ||
        'এক্সাম তৈরি করতে সমস্যা হয়েছে।';
      setMessage({ type: 'error', text: errText });
    }
  };

  const handleSaveMark = async (studentId) => {
    const val = markInputs[studentId];
    if (val === undefined || val === '') {
      setMessage({ type: 'error', text: 'মার্কস লিখুন।' });
      return;
    }
    setMessage({ type: '', text: '' });
    setSavingStudentId(studentId);
    try {
      await api.post('/academics/teacher/marks/', {
        exam: Number(selectedExamId),
        student: studentId,
        marks_obtained: Number(val),
      });
      setMessage({ type: 'success', text: `Student ${studentId} এর মার্কস সেভ হয়েছে!` });
    } catch (err) {
      const data = err.response?.data;
      const errText =
        data?.marks_obtained?.[0] ||
        data?.detail ||
        'মার্কস সেভ করতে সমস্যা হয়েছে।';
      setMessage({ type: 'error', text: errText });
    } finally {
      setSavingStudentId(null);
    }
  };

  const selectedExam = exams.find((e) => String(e.exam_id) === String(selectedExamId));
  const maxMarks = getMaxMarks(selectedExam);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-slate-900">Teacher Dashboard</h2>
          <p className="mt-1 text-sm text-slate-500">কোর্স, এক্সাম শিডিউল ও স্টুডেন্ট মার্কস ম্যানেজ করুন</p>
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

        {/* Summary Cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Assigned Courses</span>
              <BookOpen className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{courses.length}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Scheduled Exams</span>
              <Calendar className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{exams.length}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Students (Selected Course)</span>
              <Users className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{courseStudents.length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: 'courses', label: 'My Courses & Students' },
            { id: 'exams', label: 'Exam Schedule' },
            { id: 'marks', label: 'Marks Entry' },
            { id: 'ai_questions', label: 'AI Question Gen' },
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
            {/* Courses & Students Tab */}
            {tab === 'courses' && (
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="space-y-3">
                  {courses.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                      আপনাকে এখনো কোনো কোর্স অ্যাসাইন করা হয়নি।
                    </div>
                  ) : (
                    courses.map((c) => (
                      <button
                        key={c.course_id}
                        onClick={() => setSelectedCourseId(c.course_id)}
                        className={`w-full rounded-2xl border p-4 text-left transition ${
                          selectedCourseId === c.course_id
                            ? 'border-indigo-500 bg-indigo-50 shadow-sm'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-indigo-700">{c.course_id}</span>
                          <span className="text-xs text-slate-500">{c.credit} Credit</span>
                        </div>
                        <p className="mt-1 font-semibold text-slate-900">{c.course_title}</p>
                        <p className="text-xs text-slate-500">{c.department_name}</p>
                      </button>
                    ))
                  )}
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
                  <div className="border-b border-slate-200 px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-slate-800">
                      Enrolled Students {selectedCourseId ? `(${selectedCourseId})` : ''}
                    </h3>
                  </div>
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Student ID</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Email</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {courseStudents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                            এই কোর্সে কোনো স্টুডেন্ট এনরোল্ড নেই।
                          </td>
                        </tr>
                      ) : (
                        courseStudents.map((s) => (
                          <tr key={s.student_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-semibold text-slate-800">{s.student_id}</td>
                            <td className="px-4 py-3">{s.name}</td>
                            <td className="px-4 py-3">{s.department}</td>
                            <td className="px-4 py-3 text-slate-500">{s.email || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Exam Schedule Tab */}
            {tab === 'exams' && (
              <div className="grid gap-6 lg:grid-cols-3">
                <form
                  onSubmit={handleCreateExam}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <h3 className="text-base font-semibold text-slate-900">Schedule New Exam</h3>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Course</label>
                    <select
                      required
                      value={examForm.course}
                      onChange={(e) => setExamForm({ ...examForm, course: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">Select course</option>
                      {courses.map((c) => (
                        <option key={c.course_id} value={c.course_id}>
                          {c.course_id} - {c.course_title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Year</label>
                      <input
                        type="text"
                        required
                        value={examForm.academic_year}
                        onChange={(e) => setExamForm({ ...examForm, academic_year: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Semester</label>
                      <select
                        value={examForm.semester}
                        onChange={(e) => setExamForm({ ...examForm, semester: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                      >
                        <option value="Winter">Winter</option>
                        <option value="Summer">Summer</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Exam Type</label>
                      <select
                        value={examForm.exam_type}
                        onChange={(e) => setExamForm({ ...examForm, exam_type: e.target.value })}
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
                      <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
                      <input
                        type="date"
                        required
                        value={examForm.exam_date}
                        onChange={(e) => setExamForm({ ...examForm, exam_date: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Start Time</label>
                      <input
                        type="time"
                        required
                        value={examForm.start_time}
                        onChange={(e) => setExamForm({ ...examForm, start_time: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">End Time</label>
                      <input
                        type="time"
                        required
                        value={examForm.end_time}
                        onChange={(e) => setExamForm({ ...examForm, end_time: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Create Exam
                  </button>
                </form>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Exam ID</th>
                        <th className="px-4 py-3">Course</th>
                        <th className="px-4 py-3">Type</th>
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
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">{exam.exam_id}</td>
                            <td className="px-4 py-3 font-semibold text-slate-800">{exam.course}</td>
                            <td className="px-4 py-3">
                              <span className="rounded-lg bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                {exam.exam_type}
                              </span>
                            </td>
                            <td className="px-4 py-3">{exam.exam_date}</td>
                            <td className="px-4 py-3 text-slate-600">
                              {exam.start_time.slice(0, 5)} – {exam.end_time.slice(0, 5)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Marks Entry Tab */}
            {tab === 'marks' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <ClipboardEdit className="h-5 w-5 text-indigo-600" />
                    <select
                      value={selectedExamId}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium outline-none focus:border-indigo-500"
                    >
                      {exams.length === 0 && <option value="">No exams available</option>}
                      {exams.map((exam) => (
                        <option key={exam.exam_id} value={exam.exam_id}>
                          {exam.course} • {exam.exam_type} ({exam.exam_date})
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedExam && (
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                      Max Marks: {maxMarks}
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Student ID</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Marks (0 – {maxMarks})</th>
                        <th className="px-4 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {examStudents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                            এই এক্সামের কোর্সে কোনো স্টুডেন্ট এনরোল্ড নেই।
                          </td>
                        </tr>
                      ) : (
                        examStudents.map((s) => (
                          <tr key={s.student_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-semibold text-slate-800">{s.student_id}</td>
                            <td className="px-4 py-3">{s.name}</td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                min="0"
                                max={maxMarks}
                                step="0.5"
                                value={markInputs[s.student_id] ?? ''}
                                onChange={(e) =>
                                  setMarkInputs((prev) => ({ ...prev, [s.student_id]: e.target.value }))
                                }
                                placeholder="0"
                                className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => handleSaveMark(s.student_id)}
                                disabled={savingStudentId === s.student_id}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                              >
                                <Save className="h-3.5 w-3.5" />
                                {savingStudentId === s.student_id ? 'Saving...' : 'Save'}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* AI Question Generator Tab */}
            {tab === 'ai_questions' && <TeacherQuestionGenerator courses={courses} />}
          </>
        )}
      </main>
    </div>
  );
}