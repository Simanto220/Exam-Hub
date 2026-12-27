import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, GraduationCap, UserPlus } from 'lucide-react';
import api from '../api/client';

function extractError(err) {
  const data = err.response?.data;
  if (!data) return 'আবেদন জমা দিতে সমস্যা হয়েছে।';
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  const firstKey = Object.keys(data)[0];
  if (firstKey && Array.isArray(data[firstKey])) {
    return `${firstKey}: ${data[firstKey][0]}`;
  }
  return 'আবেদন জমা দিতে সমস্যা হয়েছে।';
}

export default function RegisterPage() {
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({
    role: 'STUDENT',
    user_id: '',
    name: '',
    department: '',
    year: String(new Date().getFullYear()),
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    api
      .get('/auth/departments/')
      .then((res) => {
        setDepartments(res.data);
        if (res.data.length > 0) {
          setForm((prev) => ({ ...prev, department: prev.department || res.data[0].dept_id }));
        }
      })
      .catch(() => {
        setError('Department তালিকা লোড করা যায়নি।');
      });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirm_password) {
      setError('পাসওয়ার্ড দুটি মিলছে না।');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/register/', {
        role: form.role,
        user_id: Number(form.user_id),
        name: form.name.trim(),
        department: form.department,
        year: Number(form.year),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        password: form.password,
        confirm_password: form.confirm_password,
      });
      setSubmitted(res.data);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-sky-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-200/60">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">আবেদন জমা হয়েছে!</h1>
          <p className="mt-2 text-sm text-slate-600">{submitted.detail}</p>
          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-left text-xs text-slate-600">
            <p><span className="font-semibold text-slate-700">ID:</span> {submitted.request?.user_id}</p>
            <p className="mt-1"><span className="font-semibold text-slate-700">Name:</span> {submitted.request?.name}</p>
            <p className="mt-1"><span className="font-semibold text-slate-700">Role:</span> {submitted.request?.role}</p>
            <p className="mt-1">
              <span className="font-semibold text-slate-700">Status:</span>{' '}
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-700">
                PENDING
              </span>
            </p>
          </div>
          <Link
            to="/login"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Login পেজে ফিরে যান
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-sky-50 px-4 py-8">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Create Account Request</h1>
          <p className="mt-1 text-sm text-slate-500">
            ফর্ম পূরণ করে জমা দিন — Admin Approve করলে লগইন করতে পারবেন
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Role Toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {['STUDENT', 'TEACHER'].map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setForm({ ...form, role })}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  form.role === role
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {role === 'STUDENT' ? 'Student' : 'Teacher'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {form.role === 'STUDENT' ? 'Student ID' : 'Teacher ID'} *
              </label>
              <input
                type="number"
                required
                value={form.user_id}
                onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                placeholder={form.role === 'STUDENT' ? 'যেমন: 220041105' : 'যেমন: 241401'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Full Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="আপনার পুরো নাম"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Department *</label>
              <select
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              >
                {departments.length === 0 && <option value="">লোড হচ্ছে...</option>}
                {departments.map((d) => (
                  <option key={d.dept_id} value={d.dept_id}>
                    {d.dept_id} - {d.dept_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {form.role === 'STUDENT' ? 'Admission Year' : 'Joining Year'} *
              </label>
              <input
                type="number"
                required
                min="1990"
                max="2100"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email (optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Phone (optional)</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Password *</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="কমপক্ষে ৮ অক্ষর"
                  className="w-full rounded-xl border border-slate-300 py-2 pl-3 pr-9 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Confirm Password *</label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={form.confirm_password}
                onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                placeholder="পাসওয়ার্ড আবার লিখুন"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || departments.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? 'জমা হচ্ছে...' : 'Submit Registration Request'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          আগেই অ্যাকাউন্ট আছে?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline">
            লগইন করুন
          </Link>
        </p>
      </div>
    </div>
  );
}
