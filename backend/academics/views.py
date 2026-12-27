from django.db.models import Sum
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import IsAdminRole, IsStudentRole, IsTeacherRole
from .models import Course, Department, Enrollment, Exam, Mark, Result, Student, Teacher
from .serializers import (
    CourseSerializer,
    DepartmentSerializer,
    EnrollmentSerializer,
    ExamSerializer,
    MarkSerializer,
    ResultSerializer,
    StudentSerializer,
    TeacherSerializer,
)

MAX_STUDENT_CREDITS = 21


def calculate_grade(percentage):
    if percentage >= 80:
        return 'A+', 4.00
    if percentage >= 75:
        return 'A', 3.75
    if percentage >= 70:
        return 'A-', 3.50
    if percentage >= 65:
        return 'B+', 3.25
    if percentage >= 60:
        return 'B', 3.00
    if percentage >= 55:
        return 'B-', 2.75
    if percentage >= 50:
        return 'C+', 2.50
    if percentage >= 45:
        return 'C', 2.25
    if percentage >= 40:
        return 'D', 2.00
    return 'F', 0.00


# ---------------- ADMIN VIEWSETS ----------------

class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all().order_by('dept_id')
    serializer_class = DepartmentSerializer
    permission_classes = [IsAdminRole]


class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.select_related('department', 'user').order_by('student_id')
    serializer_class = StudentSerializer
    permission_classes = [IsAdminRole]


class TeacherViewSet(viewsets.ModelViewSet):
    queryset = Teacher.objects.select_related('department', 'user').order_by('teacher_id')
    serializer_class = TeacherSerializer
    permission_classes = [IsAdminRole]


class CourseViewSet(viewsets.ModelViewSet):
    queryset = Course.objects.select_related('department', 'instructor').order_by('course_id')
    serializer_class = CourseSerializer
    permission_classes = [IsAdminRole]


class EnrollmentViewSet(viewsets.ModelViewSet):
    queryset = Enrollment.objects.select_related('student', 'course').order_by('-enrolled_at')
    serializer_class = EnrollmentSerializer
    permission_classes = [IsAdminRole]


class ExamViewSet(viewsets.ModelViewSet):
    queryset = Exam.objects.select_related('course').order_by('exam_date', 'start_time')
    serializer_class = ExamSerializer
    permission_classes = [IsAdminRole]


class MarkViewSet(viewsets.ModelViewSet):
    queryset = Mark.objects.select_related('exam__course', 'student').order_by('exam_id', 'student_id')
    serializer_class = MarkSerializer
    permission_classes = [IsAdminRole]


class ResultViewSet(viewsets.ModelViewSet):
    queryset = Result.objects.select_related('student').order_by('result_id')
    serializer_class = ResultSerializer
    permission_classes = [IsAdminRole]


# ---------------- TEACHER APIs ----------------

class TeacherCoursesView(APIView):
    permission_classes = [IsTeacherRole]

    def get(self, request):
        teacher = get_object_or_404(Teacher, user=request.user)
        courses = Course.objects.filter(instructor=teacher).select_related('department', 'instructor')
        return Response(CourseSerializer(courses, many=True).data)


class TeacherCourseStudentsView(APIView):
    permission_classes = [IsTeacherRole]

    def get(self, request, course_id):
        teacher = get_object_or_404(Teacher, user=request.user)
        course = get_object_or_404(Course, course_id=course_id, instructor=teacher)
        students = Student.objects.filter(enrollments__course=course).select_related('department').order_by('student_id')
        return Response({
            'course': CourseSerializer(course).data,
            'students': StudentSerializer(students, many=True).data,
        })


class TeacherExamsView(APIView):
    permission_classes = [IsTeacherRole]

    def get(self, request):
        teacher = get_object_or_404(Teacher, user=request.user)
        exams = Exam.objects.filter(course__instructor=teacher).select_related('course').order_by('exam_date', 'start_time')
        return Response(ExamSerializer(exams, many=True).data)

    def post(self, request):
        teacher = get_object_or_404(Teacher, user=request.user)
        course_id = request.data.get('course')
        if not Course.objects.filter(course_id=course_id, instructor=teacher).exists():
            return Response({'detail': 'এই কোর্সটি আপনার নামে অ্যাসাইন করা নেই।'}, status=status.HTTP_403_FORBIDDEN)
        serializer = ExamSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class TeacherMarksView(APIView):
    permission_classes = [IsTeacherRole]

    def get(self, request):
        teacher = get_object_or_404(Teacher, user=request.user)
        marks = Mark.objects.filter(exam__course__instructor=teacher).select_related('exam__course', 'student')
        exam_id = request.query_params.get('exam_id')
        if exam_id:
            marks = marks.filter(exam_id=exam_id)
        return Response(MarkSerializer(marks, many=True).data)

    def post(self, request):
        teacher = get_object_or_404(Teacher, user=request.user)
        exam_id = request.data.get('exam')
        student_id = request.data.get('student')
        exam = get_object_or_404(Exam.objects.select_related('course'), exam_id=exam_id)

        if exam.course.instructor_id != teacher.teacher_id:
            return Response({'detail': 'এই এক্সামের মার্কস দেওয়ার অনুমতি আপনার নেই।'}, status=status.HTTP_403_FORBIDDEN)

        if not Enrollment.objects.filter(student_id=student_id, course=exam.course).exists():
            return Response({'detail': 'এই স্টুডেন্ট কোর্সটিতে এনরোল্ড নন।'}, status=status.HTTP_400_BAD_REQUEST)

        existing = Mark.objects.filter(exam=exam, student_id=student_id).first()
        if existing:
            serializer = MarkSerializer(existing, data=request.data, partial=True)
            code = status.HTTP_200_OK
        else:
            serializer = MarkSerializer(data=request.data)
            code = status.HTTP_201_CREATED

        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=code)


# ---------------- STUDENT APIs ----------------

class StudentCoursesView(APIView):
    permission_classes = [IsStudentRole]

    def get(self, request):
        student = get_object_or_404(Student, user=request.user)
        enrollments = Enrollment.objects.filter(student=student).select_related('course__department', 'course__instructor')
        courses = [e.course for e in enrollments]
        total_credits = sum(c.credit for c in courses)
        return Response({
            'total_credits': total_credits,
            'max_credits': MAX_STUDENT_CREDITS,
            'courses': CourseSerializer(courses, many=True).data,
        })


class StudentAvailableCoursesView(APIView):
    permission_classes = [IsStudentRole]

    def get(self, request):
        student = get_object_or_404(Student, user=request.user)
        enrolled_ids = set(Enrollment.objects.filter(student=student).values_list('course_id', flat=True))
        courses = Course.objects.select_related('department', 'instructor').order_by('course_id')
        data = CourseSerializer(courses, many=True).data
        for item in data:
            item['is_enrolled'] = item['course_id'] in enrolled_ids
        return Response(data)


class StudentEnrollView(APIView):
    permission_classes = [IsStudentRole]

    def post(self, request):
        student = get_object_or_404(Student, user=request.user)
        course = get_object_or_404(Course, course_id=request.data.get('course'))

        if Enrollment.objects.filter(student=student, course=course).exists():
            return Response({'detail': 'আপনি ইতিমধ্যেই এই কোর্সে এনরোল্ড আছেন।'}, status=status.HTTP_400_BAD_REQUEST)

        current_credits = Enrollment.objects.filter(student=student).aggregate(
            total=Sum('course__credit')
        )['total'] or 0

        if current_credits + course.credit > MAX_STUDENT_CREDITS:
            return Response(
                {'detail': f'ক্রেডিট লিমিট ({MAX_STUDENT_CREDITS}) অতিক্রম করবে!'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        enrollment = Enrollment.objects.create(student=student, course=course)
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_201_CREATED)


class StudentExamsView(APIView):
    permission_classes = [IsStudentRole]

    def get(self, request):
        student = get_object_or_404(Student, user=request.user)
        exams = (
            Exam.objects.filter(course__enrollments__student=student)
            .select_related('course')
            .distinct()
            .order_by('exam_date', 'start_time')
        )
        return Response(ExamSerializer(exams, many=True).data)


class StudentMarksAndResultView(APIView):
    permission_classes = [IsStudentRole]

    def get(self, request):
        student = get_object_or_404(Student, user=request.user)
        enrollments = Enrollment.objects.filter(student=student).select_related('course')
        marks_qs = Mark.objects.filter(student=student).select_related('exam')

        marks_by_course = {}
        for m in marks_qs:
            cid = m.exam.course_id
            marks_by_course.setdefault(cid, {})[m.exam.exam_type] = float(m.marks_obtained)

        rows = []
        total_weighted_points = 0.0
        total_credits = 0

        for e in enrollments:
            c = e.course
            cm = marks_by_course.get(c.course_id, {})
            q1 = cm.get('Quiz1', 0.0)
            q2 = cm.get('Quiz2', 0.0)
            q3 = cm.get('Quiz3', 0.0)
            mid = cm.get('Mid', 0.0)
            final = cm.get('Final', 0.0)
            total_obtained = q1 + q2 + q3 + mid + final
            total_possible = float(100 * c.credit)
            percentage = round((total_obtained / total_possible) * 100, 2) if total_possible else 0.0
            letter, gp = calculate_grade(percentage)

            rows.append({
                'course_id': c.course_id,
                'course_title': c.course_title,
                'credit': c.credit,
                'quiz1': q1,
                'quiz2': q2,
                'quiz3': q3,
                'mid': mid,
                'final': final,
                'total_obtained': round(total_obtained, 2),
                'total_possible': total_possible,
                'percentage': percentage,
                'letter_grade': letter,
                'grade_point': gp,
            })
            total_weighted_points += gp * c.credit
            total_credits += c.credit

        cgpa = round(total_weighted_points / total_credits, 2) if total_credits else 0.0
        return Response({
            'student_id': student.student_id,
            'name': student.name,
            'total_credits': total_credits,
            'cgpa': cgpa,
            'courses': rows,
        })