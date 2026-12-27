from datetime import date, time
from decimal import Decimal
from django.core.management.base import BaseCommand
from accounts.models import User
from academics.models import Course, Department, Enrollment, Exam, Mark, Student, Teacher


class Command(BaseCommand):
    help = 'Seed sample data matching the original Insertions.sql plus demo courses/exams/marks'

    def handle(self, *args, **options):
        # 1. Admins (1001, 1002, 1003)
        for admin_id in (1001, 1002, 1003):
            user, created = User.objects.get_or_create(
                user_id=admin_id,
                defaults={
                    'role': User.Role.ADMIN,
                    'is_staff': True,
                    'is_superuser': True,
                },
            )
            if created:
                user.set_password(str(admin_id))
                user.save()

        # 2. Departments
        departments = [
            ('CSE', 'Computer Science and Engineering'),
            ('EEE', 'Electrical and Electronics Engineering'),
            ('ME', 'Mechanical Engineering'),
        ]
        dept_map = {}
        for dept_id, dept_name in departments:
            dept, _ = Department.objects.get_or_create(
                dept_id=dept_id,
                defaults={'dept_name': dept_name},
            )
            dept_map[dept_id] = dept

        # 3. Teachers (signal will auto-create User accounts)
        teachers_data = [
            (151401, 'Hasanul Kabir', '0172834783', 'hasan.smith@example.com', 'CSE', 2015),
            (101201, 'Azam Khan', '017223783', 'azam.johnson@example.com', 'EEE', 2010),
            (181101, 'Rafid Haque', '0172830461', 'rafid.williams@example.com', 'ME', 2018),
        ]
        teacher_map = {}
        for tid, name, phone, email, dept_id, year in teachers_data:
            teacher, _ = Teacher.objects.get_or_create(
                teacher_id=tid,
                defaults={
                    'name': name,
                    'phone': phone,
                    'email': email,
                    'department': dept_map[dept_id],
                    'joining_year': year,
                },
            )
            teacher_map[tid] = teacher

        # 4. Students (signal will auto-create User accounts)
        students_data = [
            (210041101, 'Adid', '01237843261', 'adid.doe@example.com', 'CSE', 2021),
            (210041102, 'Dipto', '01234543261', 'dipto.doe@example.com', 'CSE', 2021),
            (210041103, 'Ovi', '01237783261', 'ovi.doe@example.com', 'CSE', 2021),
            (210021101, 'Alvi', '01223843261', 'alvi.doe@example.com', 'EEE', 2021),
            (210021102, 'Mahin', '01298543261', 'mahin.doe@example.com', 'EEE', 2021),
            (210021103, 'Nahiyan', '01237716261', 'nahiyan.doe@example.com', 'EEE', 2021),
            (210011101, 'Mehedi', '01167843261', 'mehedi.doe@example.com', 'ME', 2021),
            (210011102, 'Nihal', '01954543261', 'nihal.doe@example.com', 'ME', 2021),
            (210011103, 'Kanon', '01027783261', 'kanon.doe@example.com', 'ME', 2021),
        ]
        student_map = {}
        for sid, name, phone, email, dept_id, year in students_data:
            student, _ = Student.objects.get_or_create(
                student_id=sid,
                defaults={
                    'name': name,
                    'phone': phone,
                    'email': email,
                    'department': dept_map[dept_id],
                    'admission_year': year,
                },
            )
            student_map[sid] = student

        # 5. Sample Courses
        courses_data = [
            ('CSE', 4101, 'Database Management Systems', 151401, 3),
            ('CSE', 4103, 'Software Engineering', 151401, 3),
            ('EEE', 4101, 'Digital Electronics', 101201, 3),
            ('ME', 4101, 'Thermodynamics', 181101, 3),
        ]
        course_map = {}
        for dept_id, code, title, tid, credit in courses_data:
            cid = f'{dept_id} {str(code).zfill(4)}'
            course, _ = Course.objects.get_or_create(
                course_id=cid,
                defaults={
                    'course_code': code,
                    'course_title': title,
                    'department': dept_map[dept_id],
                    'instructor': teacher_map[tid],
                    'credit': credit,
                },
            )
            course_map[cid] = course

        # 6. Sample Enrollments
        enrollments = [
            (210041101, 'CSE 4101'),
            (210041101, 'CSE 4103'),
            (210041102, 'CSE 4101'),
            (210041103, 'CSE 4101'),
            (210021101, 'EEE 4101'),
            (210011101, 'ME 4101'),
        ]
        for sid, cid in enrollments:
            Enrollment.objects.get_or_create(
                student=student_map[sid],
                course=course_map[cid],
            )

        # 7. Sample Exams (auto-generates exam_id)
        exams_data = [
            ('CSE 4101', '2026', Exam.Semester.WINTER, Exam.ExamType.QUIZ1, date(2026, 2, 10), time(10, 0), time(10, 30)),
            ('CSE 4101', '2026', Exam.Semester.WINTER, Exam.ExamType.MID, date(2026, 3, 15), time(10, 0), time(12, 0)),
            ('CSE 4101', '2026', Exam.Semester.WINTER, Exam.ExamType.FINAL, date(2026, 5, 20), time(9, 0), time(12, 0)),
        ]
        exam_map = {}
        for cid, year, sem, etype, edate, stime, etime in exams_data:
            course = course_map[cid]
            eid = int(f'{year[:4]}{str(course.course_code).zfill(4)}{Exam.TYPE_CODES[etype]}')
            exam, _ = Exam.objects.get_or_create(
                exam_id=eid,
                defaults={
                    'course': course,
                    'academic_year': year,
                    'semester': sem,
                    'exam_type': etype,
                    'exam_date': edate,
                    'start_time': stime,
                    'end_time': etime,
                },
            )
            exam_map[etype] = exam

        # 8. Sample Marks for CSE 4101 (3 credit -> Quiz max 15, Mid max 75, Final max 180)
        sample_marks = [
            (Exam.ExamType.QUIZ1, 210041101, Decimal('13')),
            (Exam.ExamType.MID, 210041101, Decimal('64')),
            (Exam.ExamType.FINAL, 210041101, Decimal('152')),
            (Exam.ExamType.QUIZ1, 210041102, Decimal('11')),
            (Exam.ExamType.MID, 210041102, Decimal('55')),
        ]
        for etype, sid, score in sample_marks:
            Mark.objects.get_or_create(
                exam=exam_map[etype],
                student=student_map[sid],
                defaults={'marks_obtained': score},
            )

        self.stdout.write(self.style.SUCCESS('Sample data seeded successfully!'))