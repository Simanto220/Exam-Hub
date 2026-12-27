from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import IsStudentRole, IsTeacherRole
from academics.models import Course, Student, Teacher
from .services import answer_student_question, build_student_prediction, generate_exam_questions


class StudentGradePredictorView(APIView):
    permission_classes = [IsStudentRole]

    def get(self, request):
        student = get_object_or_404(Student, user=request.user)
        data = build_student_prediction(student)
        return Response(data)


class StudentAIChatView(APIView):
    permission_classes = [IsStudentRole]

    def post(self, request):
        question = str(request.data.get('question', '')).strip()
        if not question:
            return Response({'detail': 'দয়া করে একটি প্রশ্ন লিখুন।'}, status=status.HTTP_400_BAD_REQUEST)
        student = get_object_or_404(Student, user=request.user)
        result = answer_student_question(student, question)
        return Response(result)


class TeacherQuestionGeneratorView(APIView):
    permission_classes = [IsTeacherRole]

    def post(self, request):
        teacher = get_object_or_404(Teacher, user=request.user)
        course_id = str(request.data.get('course', '')).strip()
        topic = str(request.data.get('topic', '')).strip()
        exam_type = str(request.data.get('exam_type', 'Mid')).strip()
        difficulty = str(request.data.get('difficulty', 'Medium')).strip()
        count = request.data.get('count', 5)

        if not course_id or not topic:
            return Response(
                {'detail': 'Course এবং Topic অবশ্যই দিতে হবে।'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if exam_type not in ('Quiz1', 'Quiz2', 'Quiz3', 'Mid', 'Final'):
            return Response({'detail': 'সঠিক Exam Type দিন।'}, status=status.HTTP_400_BAD_REQUEST)

        course = get_object_or_404(Course, course_id=course_id, instructor=teacher)
        try:
            count_int = int(count)
        except (TypeError, ValueError):
            return Response({'detail': 'প্রশ্নের সংখ্যা সঠিক নয়।'}, status=status.HTTP_400_BAD_REQUEST)

        result = generate_exam_questions(course, topic, exam_type, difficulty, count_int)
        return Response(result)
