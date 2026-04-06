from django.db import models
from django.conf import settings
import uuid
import os


def avatar_upload_path(instance, filename):
    """Store avatar as avatars/user_<id>/<filename> so each user has their own folder."""
    ext      = filename.split('.')[-1]
    filename = f"avatar.{ext}"
    return os.path.join('avatars', f"user_{instance.user.id}", filename)


class Profile(models.Model):
    id         = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user       = models.OneToOneField(
                    settings.AUTH_USER_MODEL,
                    on_delete=models.CASCADE,
                    related_name='profile'
                 )
    avatar     = models.ImageField(
                    upload_to=avatar_upload_path,
                    blank=True,
                    null=True
                 )
    bio           = models.TextField(blank=True)
    website       = models.URLField(blank=True)
    location      = models.CharField(max_length=100, blank=True)
    post_count    = models.PositiveIntegerField(default=0)
    comment_count = models.PositiveIntegerField(default=0)
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'profiles'

    def __str__(self):
        return f'Profile of {self.user.username}'