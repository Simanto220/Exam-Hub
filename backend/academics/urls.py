from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    CourseViewSet,
    DepartmentViewSet,
    EnrollmentViewSet,
    ExamViewSet,
    MarkViewSet,
    ResultViewSet,
    StudentAvailableCoursesView,
    StudentCoursesView,
    StudentEnrollView,
    StudentExamsView,
    StudentMarksAndResultView,
    StudentViewSet,
    TeacherCourseStudentsView,
    TeacherCoursesView,
    TeacherExamsView,
    TeacherMarksView,
    TeacherViewSet,
)

router = DefaultRouter()
router.register('departments', DepartmentViewSet)
router.register('students', StudentViewSet)
router.register('teachers', TeacherViewSet)
router.register('courses', CourseViewSet)
router.register('enrollments', EnrollmentViewSet)
router.register('exams', ExamViewSet)
router.register('marks', MarkViewSet)
router.register('results', ResultViewSet)

urlpatterns = [
    # Teacher endpoints
    path('teacher/courses/', TeacherCoursesView.as_view(), name='teacher-courses'),
    path('teacher/courses/<str:course_id>/students/', TeacherCourseStudentsView.as_view(), name='teacher-course-students'),
    path('teacher/exams/', TeacherExamsView.as_view(), name='teacher-exams'),
    path('teacher/marks/', TeacherMarksView.as_view(), name='teacher-marks'),

    # Student endpoints
    path('student/courses/', StudentCoursesView.as_view(), name='student-courses'),
    path('student/available-courses/', StudentAvailableCoursesView.as_view(), name='student-available-courses'),
    path('student/enroll/', StudentEnrollView.as_view(), name='student-enroll'),
    path('student/exams/', StudentExamsView.as_view(), name='student-exams'),
    path('student/marks/', StudentMarksAndResultView.as_view(), name='student-marks'),

    # Admin CRUD endpoints
    path('', include(router.urls)),
]