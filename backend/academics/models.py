from decimal import Decimal
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Department(models.Model):
    dept_id = models.CharField(max_length=10, primary_key=True)
    dept_name = models.CharField(max_length=100)

    def __str__(self):
        return f'{self.dept_id} - {self.dept_name}'


class Student(models.Model):
    student_id = models.BigIntegerField(primary_key=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='student_profile',
    )
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(max_length=100, unique=True, blank=True, null=True)
    department = models.ForeignKey(
        Department,
        on_delete=models.PROTECT,
        related_name='students',
    )
    admission_year = models.IntegerField()

    def __str__(self):
        return f'{self.student_id} - {self.name}'


class Teacher(models.Model):
    teacher_id = models.BigIntegerField(primary_key=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='teacher_profile',
    )
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(max_length=100, unique=True, blank=True, null=True)
    department = models.ForeignKey(
        Department,
        on_delete=models.PROTECT,
        related_name='teachers',
    )
    joining_year = models.IntegerField()

    def __str__(self):
        return f'{self.teacher_id} - {self.name}'


class Course(models.Model):
    course_id = models.CharField(max_length=15, primary_key=True, editable=False)
    course_code = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(9999)])
    course_title = models.CharField(max_length=100)
    department = models.ForeignKey(
        Department,
        on_delete=models.PROTECT,
        related_name='courses',
    )
    instructor = models.ForeignKey(
        Teacher,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='courses',
    )
    credit = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(6)])

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['department', 'course_code'],
                name='unique_dept_course_code',
            )
        ]

    def save(self, *args, **kwargs):
        # Functions.sql এর generate_course_id() লজিক
        if not self.course_id:
            self.course_id = f'{self.department_id} {str(self.course_code).zfill(4)}'
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.course_id} - {self.course_title}'


class Enrollment(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='enrollments')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='enrollments')
    enrolled_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'course'],
                name='unique_student_course_enrollment',
            )
        ]

    def __str__(self):
        return f'{self.student_id} -> {self.course_id}'


class Exam(models.Model):
    class Semester(models.TextChoices):
        SUMMER = 'Summer', 'Summer'
        WINTER = 'Winter', 'Winter'

    class ExamType(models.TextChoices):
        QUIZ1 = 'Quiz1', 'Quiz 1'
        QUIZ2 = 'Quiz2', 'Quiz 2'
        QUIZ3 = 'Quiz3', 'Quiz 3'
        MID = 'Mid', 'Midterm'
        FINAL = 'Final', 'Final'

    TYPE_CODES = {
        ExamType.QUIZ1: '11',
        ExamType.QUIZ2: '12',
        ExamType.QUIZ3: '13',
        ExamType.MID: '30',
        ExamType.FINAL: '50',
    }

    exam_id = models.BigIntegerField(primary_key=True, editable=False)
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='exams')
    academic_year = models.CharField(max_length=10)
    semester = models.CharField(max_length=10, choices=Semester.choices)
    exam_type = models.CharField(max_length=10, choices=ExamType.choices)
    exam_date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()

    def clean(self):
        if self.start_time and self.end_time and self.end_time <= self.start_time:
            raise ValidationError({'end_time': 'End time অবশ্যই start time এর পরে হতে হবে।'})

    def save(self, *args, **kwargs):
        # Functions.sql এর generate_exam_id() লজিক
        if not self.exam_id:
            year_prefix = str(self.academic_year)[:4]
            course_code = str(self.course.course_code).zfill(4)
            type_code = self.TYPE_CODES.get(self.exam_type, '00')
            self.exam_id = int(f'{year_prefix}{course_code}{type_code}')
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.exam_id} ({self.course_id} - {self.exam_type})'


class Mark(models.Model):
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name='marks')
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='marks')
    marks_obtained = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0'))],
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['exam', 'student'],
                name='unique_exam_student_mark',
            )
        ]

    @property
    def max_marks(self):
        credit = self.exam.course.credit
        if self.exam.exam_type in (Exam.ExamType.QUIZ1, Exam.ExamType.QUIZ2, Exam.ExamType.QUIZ3):
            return Decimal(5 * credit)
        if self.exam.exam_type == Exam.ExamType.MID:
            return Decimal(25 * credit)
        if self.exam.exam_type == Exam.ExamType.FINAL:
            return Decimal(60 * credit)
        return Decimal(0)

    def clean(self):
        # Functions.sql এর validate_marks() লজিক
        if self.exam_id and self.marks_obtained is not None:
            limit = self.max_marks
            if self.marks_obtained > limit:
                raise ValidationError(
                    {'marks_obtained': f'সর্বোচ্চ অনুমোদিত মার্কস হলো {limit}।'}
                )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.student_id} | {self.exam_id}: {self.marks_obtained}'


class Result(models.Model):
    result_id = models.BigIntegerField(primary_key=True)
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='results')
    gpa = models.FloatField(validators=[MinValueValidator(0.0), MaxValueValidator(4.0)])

    def __str__(self):
        return f'{self.student_id} - GPA: {self.gpa}'