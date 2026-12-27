import { useEffect, useState } from 'react';
import { BookOpen, Building2, CheckCircle2, Clock, GraduationCap, Trash2, Users, XCircle } from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/Navbar';

function extractError(err, fallback) {
  const data = err.response?.data;
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  const firstKey = Object.keys(data)[0];
  if (firstKey && Array.isArray(data[firstKey])) {
    return `${firstKey}: ${data[firstKey][0]}`;
  }
  return fallback;
}

export default function AdminDashboard() {
  const [tab, setTab] = useState('departments');
  const [departments, setDepartments] = useState([]);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [requests, setRequests] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [requestFilter, setRequestFilter] = useState('PENDING');
  const [actionRequestId, setActionRequestId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [deptForm, setDeptForm] = useState({ dept_id: '', dept_name: '' });
  const [studentForm, setStudentForm] = useState({
    student_id: '',
    name: '',
    phone: '',
    email: '',
    department: '',
    admission_year: String(new Date().getFullYear()),
  });
  const [teacherForm, setTeacherForm] = useState({
    teacher_id: '',
    name: '',
    phone: '',
    email: '',
    department: '',
    joining_year: String(new Date().getFullYear()),
  });
  const [courseForm, setCourseForm] = useState({
    course_code: '',
    course_title: '',
    department: '',
    instructor: '',
    credit: '3',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dRes, sRes, tRes, cRes, rRes] = await Promise.all([
        api.get('/academics/departments/'),
        api.get('/academics/students/'),
        api.get('/academics/teachers/'),
        api.get('/academics/courses/'),
        api.get('/auth/registration-requests/'),
      ]);
      setDepartments(dRes.data);
      setStudents(sRes.data);
      setTeachers(tRes.data);
      setCourses(cRes.data);
      setRequests(rRes.data.results || []);
      setPendingCount(rRes.data.pending_count || 0);
      if (dRes.data.length > 0) {
        const firstDept = dRes.data[0].dept_id;
        setStudentForm((p) => ({ ...p, department: p.department || firstDept }));
        setTeacherForm((p) => ({ ...p, department: p.department || firstDept }));
        setCourseForm((p) => ({ ...p, department: p.department || firstDept }));
      }
    } catch {
      setMessage({ type: 'error', text: 'ডেটা লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddDepartment = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      await api.post('/academics/departments/', {
        dept_id: deptForm.dept_id.trim().toUpperCase(),
        dept_name: deptForm.dept_name.trim(),
      });
      setMessage({ type: 'success', text: 'নতুন Department যোগ হয়েছে!' });
      setDeptForm({ dept_id: '', dept_name: '' });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: extractError(err, 'Department যোগ করা যায়নি।') });
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      await api.post('/academics/students/', {
        ...studentForm,
        student_id: Number(studentForm.student_id),
        admission_year: Number(studentForm.admission_year),
        email: studentForm.email.trim() || null,
        phone: studentForm.phone.trim() || null,
      });
      setMessage({ type: 'success', text: 'Student যোগ হয়েছে! (ডিফল্ট পাসওয়ার্ড: Student ID)' });
      setStudentForm((p) => ({ ...p, student_id: '', name: '', phone: '', email: '' }));
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: extractError(err, 'Student যোগ করা যায়নি।') });
    }
  };

  const handleAddTeacher = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      await api.post('/academics/teachers/', {
        ...teacherForm,
        teacher_id: Number(teacherForm.teacher_id),
        joining_year: Number(teacherForm.joining_year),
        email: teacherForm.email.trim() || null,
        phone: teacherForm.phone.trim() || null,
      });
      setMessage({ type: 'success', text: 'Teacher যোগ হয়েছে! (ডিফল্ট পাসওয়ার্ড: Teacher ID)' });
      setTeacherForm((p) => ({ ...p, teacher_id: '', name: '', phone: '', email: '' }));
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: extractError(err, 'Teacher যোগ করা যায়নি।') });
    }
  };

  const handleAddCourse = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      const res = await api.post('/academics/courses/', {
        course_code: Number(courseForm.course_code),
        course_title: courseForm.course_title.trim(),
        department: courseForm.department,
        instructor: courseForm.instructor ? Number(courseForm.instructor) : null,
        credit: Number(courseForm.credit),
      });
      setMessage({ type: 'success', text: `Course তৈরি হয়েছে! (ID: ${res.data.course_id})` });
      setCourseForm((p) => ({ ...p, course_code: '', course_title: '', instructor: '' }));
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: extractError(err, 'Course তৈরি করা যায়নি।') });
    }
  };

  const handleDelete = async (endpoint, id, label) => {
    if (!window.confirm(`${label} ডিলিট করতে চান?`)) return;
    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/academics/${endpoint}/${encodeURIComponent(id)}/`);
      setMessage({ type: 'success', text: `${label} ডিলিট হয়েছে।` });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: extractError(err, `${label} ডিলিট করা যায়নি (সম্ভবত অন্য টেবিলে ব্যবহৃত হচ্ছে)।`) });
    }
  };

  const handleApproveRequest = async (req) => {
    setMessage({ type: '', text: '' });
    setActionRequestId(req.id);
    try {
      const res = await api.post(`/auth/registration-requests/${req.id}/approve/`);
      setMessage({ type: 'success', text: res.data.detail });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: extractError(err, 'আবেদন Approve করা যায়নি।') });
    } finally {
      setActionRequestId(null);
    }
  };

  const handleRejectRequest = async (req) => {
    const reason = window.prompt(`${req.name} (${req.user_id}) এর আবেদন Reject করার কারণ লিখুন (ঐচ্ছিক):`, '');
    if (reason === null) return;
    setMessage({ type: '', text: '' });
    setActionRequestId(req.id);
    try {
      const res = await api.post(`/auth/registration-requests/${req.id}/reject/`, { reason });
      setMessage({ type: 'success', text: res.data.detail });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: extractError(err, 'আবেদন Reject করা যায়নি।') });
    } finally {
      setActionRequestId(null);
    }
  };

  const visibleRequests = requestFilter === 'PENDING'
    ? requests.filter((r) => r.status === 'PENDING')
    : requests;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-slate-900">Admin Dashboard</h2>
          <p className="mt-1 text-sm text-slate-500">Department, Student, Teacher ও Course ম্যানেজ করুন</p>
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
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Departments</span>
              <Building2 className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{departments.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Students</span>
              <GraduationCap className="h-5 w-5 text-sky-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{students.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Teachers</span>
              <Users className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{teachers.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Courses</span>
              <BookOpen className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{courses.length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: 'departments', label: 'Departments' },
            { id: 'students', label: 'Students' },
            { id: 'teachers', label: 'Teachers' },
            { id: 'courses', label: 'Courses' },
            { id: 'requests', label: 'Requests', badge: pendingCount },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    tab === t.id ? 'bg-white text-indigo-600' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            ডেটা লোড হচ্ছে...
          </div>
        ) : (
          <>
            {/* Departments Tab */}
            {tab === 'departments' && (
              <div className="grid gap-6 lg:grid-cols-3">
                <form onSubmit={handleAddDepartment} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-base font-semibold text-slate-900">Add Department</h3>
                  <input
                    type="text"
                    required
                    placeholder="Dept ID (যেমন: CSE)"
                    value={deptForm.dept_id}
                    onChange={(e) => setDeptForm({ ...deptForm, dept_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Department Name"
                    value={deptForm.dept_name}
                    onChange={(e) => setDeptForm({ ...deptForm, dept_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <button className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                    Add Department
                  </button>
                </form>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Dept ID</th>
                        <th className="px-4 py-3">Department Name</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {departments.map((d) => (
                        <tr key={d.dept_id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-800">{d.dept_id}</td>
                          <td className="px-4 py-3">{d.dept_name}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleDelete('departments', d.dept_id, d.dept_id)}
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Students Tab */}
            {tab === 'students' && (
              <div className="grid gap-6 lg:grid-cols-3">
                <form onSubmit={handleAddStudent} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-base font-semibold text-slate-900">Add Student</h3>
                  <input
                    type="number"
                    required
                    placeholder="Student ID"
                    value={studentForm.student_id}
                    onChange={(e) => setStudentForm({ ...studentForm, student_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={studentForm.name}
                    onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={studentForm.email}
                    onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={studentForm.phone}
                    onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      required
                      value={studentForm.department}
                      onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    >
                      {departments.map((d) => (
                        <option key={d.dept_id} value={d.dept_id}>{d.dept_id}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      required
                      placeholder="Admission Year"
                      value={studentForm.admission_year}
                      onChange={(e) => setStudentForm({ ...studentForm, admission_year: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                  <button className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                    Add Student
                  </button>
                </form>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Dept</th>
                        <th className="px-4 py-3">Year</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((s) => (
                        <tr key={s.student_id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-800">{s.student_id}</td>
                          <td className="px-4 py-3">
                            <p>{s.name}</p>
                            <p className="text-xs text-slate-400">{s.email || '—'}</p>
                          </td>
                          <td className="px-4 py-3">{s.department}</td>
                          <td className="px-4 py-3">{s.admission_year}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleDelete('students', s.student_id, `Student ${s.student_id}`)}
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Teachers Tab */}
            {tab === 'teachers' && (
              <div className="grid gap-6 lg:grid-cols-3">
                <form onSubmit={handleAddTeacher} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-base font-semibold text-slate-900">Add Teacher</h3>
                  <input
                    type="number"
                    required
                    placeholder="Teacher ID"
                    value={teacherForm.teacher_id}
                    onChange={(e) => setTeacherForm({ ...teacherForm, teacher_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={teacherForm.name}
                    onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={teacherForm.email}
                    onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={teacherForm.phone}
                    onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      required
                      value={teacherForm.department}
                      onChange={(e) => setTeacherForm({ ...teacherForm, department: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    >
                      {departments.map((d) => (
                        <option key={d.dept_id} value={d.dept_id}>{d.dept_id}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      required
                      placeholder="Joining Year"
                      value={teacherForm.joining_year}
                      onChange={(e) => setTeacherForm({ ...teacherForm, joining_year: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                  <button className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                    Add Teacher
                  </button>
                </form>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Dept</th>
                        <th className="px-4 py-3">Joined</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teachers.map((t) => (
                        <tr key={t.teacher_id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-800">{t.teacher_id}</td>
                          <td className="px-4 py-3">
                            <p>{t.name}</p>
                            <p className="text-xs text-slate-400">{t.email || '—'}</p>
                          </td>
                          <td className="px-4 py-3">{t.department}</td>
                          <td className="px-4 py-3">{t.joining_year}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleDelete('teachers', t.teacher_id, `Teacher ${t.teacher_id}`)}
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Courses Tab */}
            {tab === 'courses' && (
              <div className="grid gap-6 lg:grid-cols-3">
                <form onSubmit={handleAddCourse} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-base font-semibold text-slate-900">Add Course</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      required
                      value={courseForm.department}
                      onChange={(e) => setCourseForm({ ...courseForm, department: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    >
                      {departments.map((d) => (
                        <option key={d.dept_id} value={d.dept_id}>{d.dept_id}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      required
                      placeholder="Code (e.g. 4105)"
                      value={courseForm.course_code}
                      onChange={(e) => setCourseForm({ ...courseForm, course_code: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Course Title"
                    value={courseForm.course_title}
                    onChange={(e) => setCourseForm({ ...courseForm, course_title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={courseForm.instructor}
                      onChange={(e) => setCourseForm({ ...courseForm, instructor: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">No Instructor</option>
                      {teachers.map((t) => (
                        <option key={t.teacher_id} value={t.teacher_id}>{t.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      max="6"
                      required
                      placeholder="Credit"
                      value={courseForm.credit}
                      onChange={(e) => setCourseForm({ ...courseForm, credit: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                  <button className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
                    Create Course
                  </button>
                </form>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Course ID</th>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Instructor</th>
                        <th className="px-4 py-3">Credit</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {courses.map((c) => (
                        <tr key={c.course_id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-indigo-700">{c.course_id}</td>
                          <td className="px-4 py-3">{c.course_title}</td>
                          <td className="px-4 py-3 text-slate-500">{c.instructor_name || 'TBA'}</td>
                          <td className="px-4 py-3">{c.credit}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleDelete('courses', c.course_id, c.course_id)}
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {/* Registration Requests Tab */}
            {tab === 'requests' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Clock className="h-4 w-4 text-amber-500" />
                    <span>Registration Requests</span>
                    {pendingCount > 0 && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                        {pendingCount} Pending
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {[
                      { id: 'PENDING', label: 'Pending Only' },
                      { id: 'ALL', label: 'All History' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setRequestFilter(f.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          requestFilter === f.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Applicant</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Dept / Year</th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleRequests.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                            {requestFilter === 'PENDING'
                              ? 'কোনো Pending রেজিস্ট্রেশন আবেদন নেই।'
                              : 'এখনো কোনো রেজিস্ট্রেশন আবেদন আসেনি।'}
                          </td>
                        </tr>
                      ) : (
                        visibleRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-800">{req.name}</p>
                              <p className="text-xs text-slate-500">ID: {req.user_id}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                                  req.role === 'TEACHER'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-sky-50 text-sky-700'
                                }`}
                              >
                                {req.role}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {req.department_id} • {req.year}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500">
                              <p>{req.email || '—'}</p>
                              <p>{req.phone || ''}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  req.status === 'PENDING'
                                    ? 'bg-amber-100 text-amber-700'
                                    : req.status === 'APPROVED'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {req.status}
                              </span>
                              {req.rejection_reason && (
                                <p className="mt-1 text-xs text-red-600">{req.rejection_reason}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {req.status === 'PENDING' ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    onClick={() => handleApproveRequest(req)}
                                    disabled={actionRequestId === req.id}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => handleRejectRequest(req)}
                                    disabled={actionRequestId === req.id}
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  {req.reviewed_by_id ? `By #${req.reviewed_by_id}` : '—'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}