from django.contrib import admin
from .models import Course, Department, Enrollment, Exam, Mark, Result, Student, Teacher


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ('student_id', 'name', 'department', 'admission_year', 'user')
    readonly_fields = ('user',)


@admin.register(Teacher)
class TeacherAdmin(admin.ModelAdmin):
    list_display = ('teacher_id', 'name', 'department', 'joining_year', 'user')
    readonly_fields = ('user',)


admin.site.register(Department)
admin.site.register(Course)
admin.site.register(Enrollment)
admin.site.register(Exam)
admin.site.register(Mark)
admin.site.register(Result)
