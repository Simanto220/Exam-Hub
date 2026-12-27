from django.db.models.signals import post_save
from django.dispatch import receiver
from accounts.models import User
from .models import Student, Teacher


@receiver(post_save, sender=Student)
def create_user_for_student(sender, instance, created, **kwargs):
    if created and not instance.user_id:
        user, user_created = User.objects.get_or_create(
            user_id=instance.student_id,
            defaults={'role': User.Role.STUDENT},
        )
        if user_created or not user.password or not user.has_usable_password():
            user.set_password(str(instance.student_id))
            user.save()
        Student.objects.filter(pk=instance.pk).update(user=user)


@receiver(post_save, sender=Teacher)
def create_user_for_teacher(sender, instance, created, **kwargs):
    if created and not instance.user_id:
        user, user_created = User.objects.get_or_create(
            user_id=instance.teacher_id,
            defaults={'role': User.Role.TEACHER},
        )
        if user_created or not user.password or not user.has_usable_password():
            user.set_password(str(instance.teacher_id))
            user.save()
        Teacher.objects.filter(pk=instance.pk).update(user=user)
