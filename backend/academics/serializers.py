from decimal import Decimal
from rest_framework import serializers
from .models import Course, Department, Enrollment, Exam, Mark, Result, Student, Teacher


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = '__all__'


class StudentSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.dept_name', read_only=True)

    class Meta:
        model = Student
        fields = ('student_id', 'name', 'phone', 'email', 'department', 'department_name', 'admission_year', 'user')
        read_only_fields = ('user',)


class TeacherSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.dept_name', read_only=True)

    class Meta:
        model = Teacher
        fields = ('teacher_id', 'name', 'phone', 'email', 'department', 'department_name', 'joining_year', 'user')
        read_only_fields = ('user',)


class CourseSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.dept_name', read_only=True)
    instructor_name = serializers.CharField(source='instructor.name', read_only=True, default=None)

    class Meta:
        model = Course
        fields = (
            'course_id',
            'course_code',
            'course_title',
            'department',
            'department_name',
            'instructor',
            'instructor_name',
            'credit',
        )
        read_only_fields = ('course_id',)


class EnrollmentSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.name', read_only=True)
    course_title = serializers.CharField(source='course.course_title', read_only=True)
    credit = serializers.IntegerField(source='course.credit', read_only=True)

    class Meta:
        model = Enrollment
        fields = ('id', 'student', 'student_name', 'course', 'course_title', 'credit', 'enrolled_at')
        read_only_fields = ('id', 'enrolled_at')


class ExamSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source='course.course_title', read_only=True)
    credit = serializers.IntegerField(source='course.credit', read_only=True)

    class Meta:
        model = Exam
        fields = (
            'exam_id',
            'course',
            'course_title',
            'credit',
            'academic_year',
            'semester',
            'exam_type',
            'exam_date',
            'start_time',
            'end_time',
        )
        read_only_fields = ('exam_id',)

    def validate(self, attrs):
        start_time = attrs.get('start_time', getattr(self.instance, 'start_time', None))
        end_time = attrs.get('end_time', getattr(self.instance, 'end_time', None))
        if start_time and end_time and end_time <= start_time:
            raise serializers.ValidationError({'end_time': 'End time অবশ্যই start time এর পরে হতে হবে।'})
        return attrs


class MarkSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.name', read_only=True)
    course_id = serializers.CharField(source='exam.course_id', read_only=True)
    exam_type = serializers.CharField(source='exam.exam_type', read_only=True)
    max_marks = serializers.SerializerMethodField()

    class Meta:
        model = Mark
        fields = ('id', 'exam', 'course_id', 'exam_type', 'student', 'student_name', 'marks_obtained', 'max_marks')
        read_only_fields = ('id',)

    def get_max_marks(self, obj):
        return float(obj.max_marks)

    def validate(self, attrs):
        exam = attrs.get('exam', getattr(self.instance, 'exam', None))
        marks = attrs.get('marks_obtained', getattr(self.instance, 'marks_obtained', None))
        if exam and marks is not None:
            credit = exam.course.credit
            if exam.exam_type in (Exam.ExamType.QUIZ1, Exam.ExamType.QUIZ2, Exam.ExamType.QUIZ3):
                limit = Decimal(5 * credit)
            elif exam.exam_type == Exam.ExamType.MID:
                limit = Decimal(25 * credit)
            elif exam.exam_type == Exam.ExamType.FINAL:
                limit = Decimal(60 * credit)
            else:
                limit = Decimal(0)
            if marks > limit:
                raise serializers.ValidationError({'marks_obtained': f'সর্বোচ্চ অনুমোদিত মার্কস হলো {limit}।'})
        return attrs


class ResultSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.name', read_only=True)

    class Meta:
        model = Result
        fields = ('result_id', 'student', 'student_name', 'gpa')