from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from academics.models import Department, Student, Teacher
from .models import RegistrationRequest, User
from .permissions import IsAdminRole
from .serializers import (
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    PublicRegisterSerializer,
    RegistrationRequestSerializer,
    UserSerializer,
)


class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        user = request.user
        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password'])

        return Response(
            {'detail': 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!'},
            status=status.HTTP_200_OK,
        )


class PublicDepartmentListView(APIView):
    permission_classes = [AllowAny]

    def get(self, _request):
        departments = Department.objects.all().order_by('dept_id').values('dept_id', 'dept_name')
        return Response(list(departments))


class PublicRegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PublicRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        req = serializer.save()
        return Response(
            {
                'detail': 'আপনার রেজিস্ট্রেশন আবেদন জমা হয়েছে! Admin Approve করলে আপনি লগইন করতে পারবেন।',
                'request': RegistrationRequestSerializer(req).data,
            },
            status=status.HTTP_201_CREATED,
        )


class RegistrationRequestListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        status_filter = request.query_params.get('status', '').upper()
        qs = RegistrationRequest.objects.select_related('reviewed_by').all()
        if status_filter in RegistrationRequest.Status.values:
            qs = qs.filter(status=status_filter)
        pending_count = RegistrationRequest.objects.filter(
            status=RegistrationRequest.Status.PENDING
        ).count()
        return Response({
            'pending_count': pending_count,
            'results': RegistrationRequestSerializer(qs, many=True).data,
        })


class ApproveRegistrationRequestView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        with transaction.atomic():
            reg_req = get_object_or_404(
                RegistrationRequest.objects.select_for_update(),
                pk=pk,
            )
            if reg_req.status != RegistrationRequest.Status.PENDING:
                return Response(
                    {'detail': 'এই আবেদনটি ইতিমধ্যেই প্রসেস করা হয়েছে।'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if User.objects.filter(user_id=reg_req.user_id).exists():
                return Response(
                    {'detail': 'এই ID দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট তৈরি আছে।'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            department = Department.objects.filter(dept_id=reg_req.department_id).first()
            if not department:
                return Response(
                    {'detail': f'Department {reg_req.department_id} পাওয়া যায়নি।'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if reg_req.email and (
                Student.objects.filter(email__iexact=reg_req.email).exists()
                or Teacher.objects.filter(email__iexact=reg_req.email).exists()
            ):
                return Response(
                    {'detail': 'এই ইমেইল ইতিমধ্যেই ব্যবহৃত হচ্ছে।'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Create User first with the user's already-hashed password so signals keep it intact
            user = User(
                user_id=reg_req.user_id,
                role=reg_req.role,
                password=reg_req.password,
                is_active=True,
            )
            user.save()

            if reg_req.role == RegistrationRequest.Role.STUDENT:
                Student.objects.create(
                    student_id=reg_req.user_id,
                    user=user,
                    name=reg_req.name,
                    phone=reg_req.phone,
                    email=reg_req.email,
                    department=department,
                    admission_year=reg_req.year,
                )
            else:
                Teacher.objects.create(
                    teacher_id=reg_req.user_id,
                    user=user,
                    name=reg_req.name,
                    phone=reg_req.phone,
                    email=reg_req.email,
                    department=department,
                    joining_year=reg_req.year,
                )

            reg_req.status = RegistrationRequest.Status.APPROVED
            reg_req.reviewed_at = timezone.now()
            reg_req.reviewed_by = request.user
            reg_req.save(update_fields=['status', 'reviewed_at', 'reviewed_by'])

        return Response(
            {
                'detail': f'{reg_req.name} ({reg_req.user_id}) Approve করা হয়েছে! এখন সে লগইন করতে পারবে।',
                'request': RegistrationRequestSerializer(reg_req).data,
            },
            status=status.HTTP_200_OK,
        )


class RejectRegistrationRequestView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        reg_req = get_object_or_404(RegistrationRequest, pk=pk)
        if reg_req.status != RegistrationRequest.Status.PENDING:
            return Response(
                {'detail': 'এই আবেদনটি ইতিমধ্যেই প্রসেস করা হয়েছে।'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = (request.data.get('reason') or '').strip()[:255]
        reg_req.status = RegistrationRequest.Status.REJECTED
        reg_req.rejection_reason = reason
        reg_req.reviewed_at = timezone.now()
        reg_req.reviewed_by = request.user
        reg_req.save(update_fields=['status', 'rejection_reason', 'reviewed_at', 'reviewed_by'])

        return Response(
            {
                'detail': f'{reg_req.name} ({reg_req.user_id}) এর আবেদন Reject করা হয়েছে।',
                'request': RegistrationRequestSerializer(reg_req).data,
            },
            status=status.HTTP_200_OK,
        )
