from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    ApproveRegistrationRequestView,
    ChangePasswordView,
    LoginView,
    MeView,
    PublicDepartmentListView,
    PublicRegisterView,
    RegistrationRequestListView,
    RejectRegistrationRequestView,
)

urlpatterns = [
    path('login/', LoginView.as_view(), name='auth-login'),
    path('refresh/', TokenRefreshView.as_view(), name='auth-refresh'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('change-password/', ChangePasswordView.as_view(), name='auth-change-password'),
    path('departments/', PublicDepartmentListView.as_view(), name='auth-departments'),
    path('register/', PublicRegisterView.as_view(), name='auth-register'),
    path('registration-requests/', RegistrationRequestListView.as_view(), name='registration-requests-list'),
    path('registration-requests/<int:pk>/approve/', ApproveRegistrationRequestView.as_view(), name='registration-request-approve'),
    path('registration-requests/<int:pk>/reject/', RejectRegistrationRequestView.as_view(), name='registration-request-reject'),
]
