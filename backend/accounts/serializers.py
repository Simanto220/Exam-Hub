from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from academics.models import Department, Student, Teacher
from .models import RegistrationRequest, User


class UserSerializer(serializers.ModelSerializer):
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('user_id', 'role', 'is_active', 'created_at', 'profile')

    def get_profile(self, obj):
        if obj.role == User.Role.STUDENT and hasattr(obj, 'student_profile'):
            s = obj.student_profile
            return {
                'id': s.student_id,
                'name': s.name,
                'email': s.email,
                'phone': s.phone,
                'department': s.department_id,
                'admission_year': s.admission_year,
            }
        if obj.role == User.Role.TEACHER and hasattr(obj, 'teacher_profile'):
            t = obj.teacher_profile
            return {
                'id': t.teacher_id,
                'name': t.name,
                'email': t.email,
                'phone': t.phone,
                'department': t.department_id,
                'joining_year': t.joining_year,
            }
        return {'id': obj.user_id, 'name': 'Admin'}


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['user_id'] = user.user_id
        token['role'] = user.role
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(write_only=True, required=True)
    confirm_password = serializers.CharField(write_only=True, required=True)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('বর্তমান পাসওয়ার্ডটি সঠিক নয়।')
        return value

    def validate(self, attrs):
        old_password = attrs.get('old_password')
        new_password = attrs.get('new_password')
        confirm_password = attrs.get('confirm_password')
        user = self.context['request'].user

        if new_password != confirm_password:
            raise serializers.ValidationError({'confirm_password': 'নতুন পাসওয়ার্ড দুটি মিলছে না।'})

        if old_password and new_password == old_password:
            raise serializers.ValidationError({'new_password': 'নতুন পাসওয়ার্ড বর্তমান পাসওয়ার্ডের চেয়ে ভিন্ন হতে হবে।'})

        try:
            validate_password(new_password, user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'new_password': list(exc.messages)})

        return attrs


class PublicRegisterSerializer(serializers.Serializer):
    user_id = serializers.IntegerField(min_value=1)
    role = serializers.ChoiceField(choices=RegistrationRequest.Role.choices)
    name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, allow_null=True)
    email = serializers.EmailField(max_length=100, required=False, allow_blank=True, allow_null=True)
    department = serializers.CharField(max_length=10)
    year = serializers.IntegerField(min_value=1990, max_value=2100)
    password = serializers.CharField(write_only=True, required=True)
    confirm_password = serializers.CharField(write_only=True, required=True)

    def validate_user_id(self, value):
        if User.objects.filter(user_id=value).exists():
            raise serializers.ValidationError('এই ID দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট আছে।')
        if Student.objects.filter(student_id=value).exists() or Teacher.objects.filter(teacher_id=value).exists():
            raise serializers.ValidationError('এই ID ইতিমধ্যেই ব্যবহৃত হচ্ছে।')
        if RegistrationRequest.objects.filter(
            user_id=value, status=RegistrationRequest.Status.PENDING
        ).exists():
            raise serializers.ValidationError('এই ID দিয়ে ইতিমধ্যেই একটি Pending আবেদন আছে।')
        return value

    def validate_department(self, value):
        dept_id = value.strip().upper()
        if not Department.objects.filter(dept_id=dept_id).exists():
            raise serializers.ValidationError('সঠিক Department নির্বাচন করুন।')
        return dept_id

    def validate_email(self, value):
        if not value:
            return None
        email = value.strip().lower()
        if Student.objects.filter(email__iexact=email).exists() or Teacher.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError('এই ইমেইল ইতিমধ্যেই ব্যবহৃত হচ্ছে।')
        if RegistrationRequest.objects.filter(
            email__iexact=email, status=RegistrationRequest.Status.PENDING
        ).exists():
            raise serializers.ValidationError('এই ইমেইল দিয়ে ইতিমধ্যেই একটি Pending আবেদন আছে।')
        return email

    def validate(self, attrs):
        password = attrs.get('password')
        confirm_password = attrs.get('confirm_password')
        if password != confirm_password:
            raise serializers.ValidationError({'confirm_password': 'পাসওয়ার্ড দুটি মিলছে না।'})

        temp_user = User(user_id=attrs.get('user_id'), role=attrs.get('role'))
        try:
            validate_password(password, user=temp_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})

        return attrs

    def create(self, validated_data):
        return RegistrationRequest.objects.create(
            user_id=validated_data['user_id'],
            password=make_password(validated_data['password']),
            role=validated_data['role'],
            name=validated_data['name'].strip(),
            phone=(validated_data.get('phone') or '').strip() or None,
            email=validated_data.get('email') or None,
            department_id=validated_data['department'],
            year=validated_data['year'],
            status=RegistrationRequest.Status.PENDING,
        )


class RegistrationRequestSerializer(serializers.ModelSerializer):
    reviewed_by_id = serializers.IntegerField(source='reviewed_by.user_id', read_only=True, default=None)

    class Meta:
        model = RegistrationRequest
        fields = (
            'id',
            'user_id',
            'role',
            'name',
            'phone',
            'email',
            'department_id',
            'year',
            'status',
            'rejection_reason',
            'created_at',
            'reviewed_at',
            'reviewed_by_id',
        )
