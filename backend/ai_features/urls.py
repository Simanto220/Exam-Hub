from django.urls import path
from .views import StudentAIChatView, StudentGradePredictorView, TeacherQuestionGeneratorView

urlpatterns = [
    path('student/predictor/', StudentGradePredictorView.as_view(), name='student-grade-predictor'),
    path('student/chat/', StudentAIChatView.as_view(), name='student-ai-chat'),
    path('teacher/generate-questions/', TeacherQuestionGeneratorView.as_view(), name='teacher-question-generator'),
]
