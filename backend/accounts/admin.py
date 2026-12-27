from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import RegistrationRequest, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('user_id', 'role', 'is_staff', 'is_active', 'created_at')
    list_filter = ('role', 'is_staff', 'is_active')
    search_fields = ('user_id',)
    ordering = ('user_id',)

    fieldsets = (
        (None, {'fields': ('user_id', 'password', 'role')}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
    )
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('user_id', 'role', 'password1', 'password2', 'is_staff', 'is_active'),
        }),
    )


@admin.register(RegistrationRequest)
class RegistrationRequestAdmin(admin.ModelAdmin):
    list_display = ('user_id', 'name', 'role', 'department_id', 'year', 'status', 'created_at')
    list_filter = ('status', 'role', 'department_id')
    search_fields = ('user_id', 'name', 'email')
    readonly_fields = ('password', 'created_at', 'reviewed_at', 'reviewed_by')
