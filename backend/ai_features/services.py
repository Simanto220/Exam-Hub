import json
import os
import urllib.error
import urllib.request
from academics.models import Enrollment, Exam, Mark
from academics.views import calculate_grade

GRADE_TARGETS = [
    ('A+', 80),
    ('A', 75),
    ('A-', 70),
    ('B+', 65),
    ('B', 60),
    ('Pass (D)', 40),
]


def _clamp(val, low, high):
    return max(low, min(high, val))


def build_student_prediction(student):
    enrollments = (
        Enrollment.objects.filter(student=student)
        .select_related('course')
        .order_by('course_id')
    )
    marks_qs = Mark.objects.filter(student=student).select_related('exam')

    marks_by_course = {}
    for m in marks_qs:
        cid = m.exam.course_id
        marks_by_course.setdefault(cid, {})[m.exam.exam_type] = float(m.marks_obtained)

    courses_analysis = []
    projected_weighted = 0.0
    total_credits = 0
    at_risk_count = 0

    for enrollment in enrollments:
        course = enrollment.course
        credit = course.credit
        cm = marks_by_course.get(course.course_id, {})

        q1 = cm.get('Quiz1', 0.0)
        q2 = cm.get('Quiz2', 0.0)
        q3 = cm.get('Quiz3', 0.0)
        mid = cm.get('Mid', 0.0)
        final = cm.get('Final')  # None if final not graded yet

        max_quiz_total = 15.0 * credit
        max_mid = 25.0 * credit
        max_pre_final = 40.0 * credit
        max_final = 60.0 * credit
        max_total = 100.0 * credit

        quiz_total = q1 + q2 + q3
        pre_final = quiz_total + mid
        has_any_mark = bool(cm)

        # কতটুকু অ্যাসেসমেন্ট ইতিমধ্যে মার্ক হয়েছে তার ভিত্তিতে আসল pace বের করা
        assessed_possible = 0.0
        assessed_obtained = 0.0
        for q_key in ('Quiz1', 'Quiz2', 'Quiz3'):
            if q_key in cm:
                assessed_possible += 5.0 * credit
                assessed_obtained += cm[q_key]
        if 'Mid' in cm:
            assessed_possible += max_mid
            assessed_obtained += mid
        if final is not None:
            assessed_possible += max_final
            assessed_obtained += final

        current_pace_pct = (
            round((assessed_obtained / assessed_possible) * 100, 1)
            if assessed_possible > 0
            else 0.0
        )

        # রিস্ক লেভেল ও স্টাডি পরামর্শ
        if not has_any_mark:
            risk_level = 'NO_DATA'
            recommendation = 'এখনো কোনো মার্কস এন্ট্রি হয়নি — নিয়মিত ক্লাস ও কুইজের প্রস্তুতি নিন।'
        elif current_pace_pct >= 75:
            risk_level = 'STRONG'
            recommendation = 'দারুণ পারফরম্যান্স! এই ধারাবাহিকতা ধরে রাখলে ভালো গ্রেড নিশ্চিত।'
        elif current_pace_pct >= 55:
            risk_level = 'MODERATE'
            recommendation = 'মাঝারি অবস্থানে আছেন। দুর্বল টপিকগুলো রিভিশন দিলে গ্রেড এক ধাপ বাড়ানো সম্ভব।'
        else:
            risk_level = 'AT_RISK'
            at_risk_count += 1
            recommendation = 'সতর্কতা! এই কোর্সে বাড়তি মনোযোগ দিন ও দ্রুত টিচার/সহপাঠীর সাহায্য নিন।'

        if has_any_mark and 'Mid' in cm and max_quiz_total > 0:
            quiz_pct = (quiz_total / max_quiz_total) * 100
            mid_pct = (mid / max_mid) * 100
            if mid_pct + 15 < quiz_pct:
                recommendation += ' (কুইজের তুলনায় মিডে স্কোর কমেছে — বড় প্রশ্নের অনুশীলন বাড়ান।)'

        # Final হয়ে গেলে আসল রেজাল্ট, না হলে গ্রেড টার্গেট প্রেডিকশন
        targets = []
        if final is not None:
            status = 'COMPLETED'
            total_obtained = round(pre_final + final, 2)
            projected_pct = round((total_obtained / max_total) * 100, 2)
            projected_letter, projected_gp = calculate_grade(projected_pct)
        else:
            status = 'IN_PROGRESS'
            total_obtained = round(pre_final, 2)
            # বর্তমান pace ধরে Final-এ সম্ভাব্য স্কোর
            projected_final = (current_pace_pct / 100.0) * max_final if assessed_possible > 0 else 0.0
            projected_pct = round(((pre_final + projected_final) / max_total) * 100, 2)
            projected_letter, projected_gp = calculate_grade(projected_pct)

            for label, min_pct in GRADE_TARGETS:
                target_total = (min_pct / 100.0) * max_total
                needed = round(target_total - pre_final, 2)
                if needed <= 0:
                    feasibility = 'ACHIEVED'
                    needed_clamped = 0.0
                    needed_pct = 0.0
                elif needed <= max_final:
                    feasibility = 'ACHIEVABLE'
                    needed_clamped = needed
                    needed_pct = round((needed / max_final) * 100, 1)
                else:
                    feasibility = 'NOT_POSSIBLE'
                    needed_clamped = needed
                    needed_pct = round((needed / max_final) * 100, 1)

                targets.append({
                    'grade': label,
                    'min_total_pct': min_pct,
                    'needed_in_final': needed_clamped,
                    'max_final': max_final,
                    'needed_final_pct': needed_pct,
                    'feasibility': feasibility,
                })

        projected_weighted += projected_gp * credit
        total_credits += credit

        courses_analysis.append({
            'course_id': course.course_id,
            'course_title': course.course_title,
            'credit': credit,
            'status': status,
            'pre_final_obtained': round(pre_final, 2),
            'pre_final_max': max_pre_final,
            'final_obtained': final,
            'final_max': max_final,
            'current_pace_pct': current_pace_pct,
            'projected_pct': _clamp(projected_pct, 0.0, 100.0),
            'projected_grade': projected_letter,
            'projected_gp': projected_gp,
            'risk_level': risk_level,
            'recommendation': recommendation,
            'targets': targets,
        })

    graded_courses = [c for c in courses_analysis if c['risk_level'] != 'NO_DATA']
    weakest = min(graded_courses, key=lambda c: c['current_pace_pct']) if graded_courses else None
    strongest = max(graded_courses, key=lambda c: c['current_pace_pct']) if graded_courses else None
    projected_cgpa = round(projected_weighted / total_credits, 2) if total_credits > 0 else 0.0

    if not graded_courses:
        overall_advice = 'প্রেডিকশন দেখার জন্য এখনো পর্যাপ্ত মার্কস পাওয়া যায়নি।'
    elif at_risk_count > 0:
        overall_advice = f'মোট {at_risk_count}টি কোর্সে সতর্কতা রয়েছে। আগে {weakest["course_id"]} কোর্সটিতে ফোকাস করুন!'
    else:
        overall_advice = f'আপনার অগ্রগতি ভালো! সবচেয়ে শক্তিশালী কোর্স {strongest["course_id"]}, আর আরেকটু উন্নতির সুযোগ আছে {weakest["course_id"]}-এ।'

    return {
        'student_id': student.student_id,
        'name': student.name,
        'projected_cgpa': projected_cgpa,
        'at_risk_count': at_risk_count,
        'weakest_course': weakest['course_id'] if weakest else None,
        'strongest_course': strongest['course_id'] if strongest else None,
        'overall_advice': overall_advice,
        'courses': courses_analysis,
    }


def _build_local_chat_reply(student, question, prediction):
    q = question.lower()
    exams = (
        Exam.objects.filter(course__enrollments__student=student)
        .select_related('course')
        .distinct()
        .order_by('exam_date', 'start_time')
    )

    if any(k in q for k in ('exam', 'routine', 'schedule', 'পরীক্ষা', 'রুটিন', 'এক্সাম')):
        if not exams:
            return 'আপনার এনরোল্ড কোর্সগুলোতে এখনো কোনো এক্সাম শিডিউল করা হয়নি।'
        lines = ['আপনার এক্সাম রুটিন:']
        for e in exams:
            lines.append(
                f'• {e.course_id} ({e.exam_type}) — {e.exam_date} ({e.start_time.strftime("%H:%M")}–{e.end_time.strftime("%H:%M")})'
            )
        return '\n'.join(lines)

    if any(k in q for k in ('weak', 'focus', 'risk', 'খারাপ', 'দুর্বল', 'কোন কোর্স')):
        if not prediction['weakest_course']:
            return 'এখনো কোনো মার্কস পাওয়া যায়নি, তাই দুর্বল কোর্স নির্ণয় করা যাচ্ছে না।'
        weak = next(c for c in prediction['courses'] if c['course_id'] == prediction['weakest_course'])
        return (
            f'আপনার সবচেয়ে বেশি ফোকাস দরকার {weak["course_id"]} ({weak["course_title"]})-এ।\n'
            f'বর্তমান pace: {weak["current_pace_pct"]}% (Projected: {weak["projected_grade"]})\n'
            f'পরামর্শ: {weak["recommendation"]}'
        )

    if any(k in q for k in ('cgpa', 'gpa', 'result', 'রেজাল্ট', 'সিজিপিএ')):
        return (
            f'আপনার বর্তমান Projected CGPA হলো {prediction["projected_cgpa"]:.2f}।\n'
            f'{prediction["overall_advice"]}'
        )

    if any(k in q for k in ('mark', 'score', 'grade', 'target', 'a+', 'মার্ক', 'গ্রেড', 'ফাইনাল')):
        if not prediction['courses']:
            return 'আপনি এখনো কোনো কোর্সে এনরোল করেননি।'
        lines = ['আপনার কোর্সভিত্তিক অবস্থা:']
        for c in prediction['courses']:
            if c['status'] == 'COMPLETED':
                lines.append(
                    f'• {c["course_id"]}: {c["projected_grade"]} ({c["projected_pct"]}%) — Completed'
                )
            else:
                aplus = next((t for t in c['targets'] if t['grade'] == 'A+'), None)
                extra = ''
                if aplus:
                    extra = (
                        ' (A+ নিশ্চিত!)' if aplus['feasibility'] == 'ACHIEVED'
                        else f' (A+ পেতে Final-এ {aplus["needed_in_final"]}/{aplus["max_final"]} লাগবে)'
                        if aplus['feasibility'] == 'ACHIEVABLE'
                        else ' (A+ এখন সম্ভব নয়, পরের সেরা গ্রেড টার্গেট করুন)'
                    )
                lines.append(
                    f'• {c["course_id"]}: Pace {c["current_pace_pct"]}% | Projected {c["projected_grade"]}{extra}'
                )
        return '\n'.join(lines)

    return (
        f'হ্যালো {student.name}! আমি আপনার Exam Hub Study Assistant।\n'
        'আপনি আমাকে জিজ্ঞেস করতে পারেন:\n'
        '• "আমার পরের এক্সাম কবে?"\n'
        '• "কোন কোর্সে আমি দুর্বল?"\n'
        '• "আমার Projected CGPA কত?"\n'
        '• "A+ পেতে Final-এ কত মার্কস লাগবে?"'
    )


def answer_student_question(student, question):
    prediction = build_student_prediction(student)
    api_key = os.getenv('GEMINI_API_KEY', '').strip()

    if api_key:
        exams = list(
            Exam.objects.filter(course__enrollments__student=student)
            .select_related('course')
            .values('course_id', 'exam_type', 'exam_date', 'start_time', 'end_time')
        )
        context = {
            'student': student.name,
            'projected_cgpa': prediction['projected_cgpa'],
            'weakest_course': prediction['weakest_course'],
            'strongest_course': prediction['strongest_course'],
            'courses': prediction['courses'],
            'exams': [
                {
                    **e,
                    'exam_date': str(e['exam_date']),
                    'start_time': str(e['start_time'])[:5],
                    'end_time': str(e['end_time'])[:5],
                }
                for e in exams
            ],
        }
        prompt = (
            'You are Exam Hub AI Study Assistant. Reply concisely and helpfully in the same language '
            'the student uses (Bangla, Banglish, or English). Use only the provided student data.\n\n'
            f'Student Data JSON:\n{json.dumps(context, ensure_ascii=False)}\n\n'
            f'Student Question: {question}'
        )
        model = os.getenv('GEMINI_MODEL', 'gemini-3.5-flash-lite').strip()
        url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}'
        payload = json.dumps({'contents': [{'parts': [{'text': prompt}]}]}).encode('utf-8')
        req = urllib.request.Request(
            url,
            data=payload,
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                body = json.loads(resp.read().decode('utf-8'))
                reply = body['candidates'][0]['content']['parts'][0]['text'].strip()
                return {'reply': reply, 'mode': 'gemini'}
        except (urllib.error.URLError, KeyError, IndexError, TimeoutError, ValueError):
            pass

    return {'reply': _build_local_chat_reply(student, question, prediction), 'mode': 'local'}


def _build_local_questions(course, topic, exam_type, difficulty, count):
    credit = course.credit
    total_marks = (
        5 * credit if exam_type in ('Quiz1', 'Quiz2', 'Quiz3')
        else 25 * credit if exam_type == 'Mid'
        else 60 * credit
    )
    per_mark = round(total_marks / count, 1) if count else total_marks

    templates = {
        'Easy': [
            f'Define the core concept of {topic} with a simple example.',
            f'List the main components or characteristics of {topic}.',
            f'Explain why {topic} is important in {course.course_title}.',
            f'Differentiate briefly between two key approaches used in {topic}.',
            f'State the basic steps involved in working with {topic}.',
            f'Give two real-world applications of {topic}.',
        ],
        'Medium': [
            f'Explain how {topic} works step-by-step using a clear diagram or example.',
            f'Compare and contrast the advantages and limitations of {topic}.',
            f'Given a practical scenario in {course.course_title}, how would you apply {topic}?',
            f'Analyze the common mistakes made while implementing {topic} and how to avoid them.',
            f'Explain the relationship between {topic} and performance/efficiency in {course.course_title}.',
            f'Solve a moderate problem demonstrating the use of {topic}.',
        ],
        'Hard': [
            f'Design a complete solution for a complex real-world problem using {topic}. Justify your design decisions.',
            f'Critically evaluate the trade-offs and edge cases of {topic} under heavy constraints.',
            f'Compare multiple advanced techniques related to {topic} and recommend the best one for an enterprise system.',
            f'Identify potential failure scenarios in {topic} and propose a fault-tolerant architecture.',
            f'Prove or rigorously justify why your chosen strategy in {topic} is optimal.',
            f'Extend the standard model of {topic} to handle a novel requirement in {course.course_title}.',
        ],
    }

    pool = templates.get(difficulty, templates['Medium'])
    lines = [
        f'Course: {course.course_id} — {course.course_title}',
        f'Exam Type: {exam_type} | Difficulty: {difficulty} | Total Marks: {total_marks}',
        f'Topic / Syllabus: {topic}',
        '-' * 56,
        '',
    ]
    for i in range(1, count + 1):
        prompt_text = pool[(i - 1) % len(pool)]
        lines.append(f'Q{i}. [{per_mark} marks] {prompt_text}')
        lines.append('')

    lines.append('Note: Add GEMINI_API_KEY in backend/.env for fully tailored AI-generated questions.')
    return '\n'.join(lines)


def generate_exam_questions(course, topic, exam_type, difficulty='Medium', count=5):
    count = max(1, min(15, int(count)))
    credit = course.credit
    total_marks = (
        5 * credit if exam_type in ('Quiz1', 'Quiz2', 'Quiz3')
        else 25 * credit if exam_type == 'Mid'
        else 60 * credit
    )
    api_key = os.getenv('GEMINI_API_KEY', '').strip()

    if api_key:
        prompt = (
            f'You are a university professor creating an exam paper.\n'
            f'Course: {course.course_id} - {course.course_title} ({credit} credits)\n'
            f'Exam Type: {exam_type} (Total Marks: {total_marks})\n'
            f'Topic/Syllabus: {topic}\n'
            f'Difficulty: {difficulty}\n'
            f'Number of Questions: {count}\n\n'
            f'Generate a clean, well-structured exam question draft with marks per question summing to {total_marks}. '
            f'Include clear instructions at the top and write in professional English (or Bangla if the topic is written in Bangla).'
        )
        model = os.getenv('GEMINI_MODEL', 'gemini-3.5-flash-lite').strip()
        url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}'
        payload = json.dumps({'contents': [{'parts': [{'text': prompt}]}]}).encode('utf-8')
        req = urllib.request.Request(
            url,
            data=payload,
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                body = json.loads(resp.read().decode('utf-8'))
                content = body['candidates'][0]['content']['parts'][0]['text'].strip()
                return {
                    'course_id': course.course_id,
                    'exam_type': exam_type,
                    'total_marks': total_marks,
                    'questions': content,
                    'mode': 'gemini',
                }
        except (urllib.error.URLError, KeyError, IndexError, TimeoutError, ValueError):
            pass

    return {
        'course_id': course.course_id,
        'exam_type': exam_type,
        'total_marks': total_marks,
        'questions': _build_local_questions(course, topic, exam_type, difficulty, count),
        'mode': 'local',
    }