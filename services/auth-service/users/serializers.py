from rest_framework import serializers
from .models import Profile
from authentication.models import User

class ProfileSerializer(serializers.ModelSerializer):
    avatar = serializers.SerializerMethodField()

    class Meta:
        model  = Profile
        fields = [
            'id', 'bio', 'avatar', 'website',
            'location', 'post_count', 'comment_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'post_count', 'comment_count', 'created_at', 'updated_at']

    def get_avatar(self, obj):
        if obj.avatar:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.avatar.url)
            return f"http://localhost:8001{obj.avatar.url}"
        return None

class PublicUserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)
    class Meta:
        model = User
        fields = ['id', 'username', 'full_name','role','created_at',  'profile']
        read_only_fields = fields
    
    def get_profile(self, obj):
        try:
            return ProfileSerializer(
                obj.profile,
                context=self.context
            ).data
        except Profile.DoesNotExist:
            return None

class PrivateUserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'full_name','role','created_at',  'profile']
        read_only_fields = ['id', 'role', 'email', 'created_at']
    
    def get_profile(self, obj):
        try:
            return ProfileSerializer(
                obj.profile,
                context=self.context
            ).data
        except Profile.DoesNotExist:
            return None
        
class UpdateProfileSerializer(serializers.ModelSerializer):

    full_name = serializers.CharField(source = 'user.full_name', required=False)
    bio = serializers.CharField(required=False, allow_blank=True)
    website = serializers.URLField(required=False, allow_blank=True)
    location = serializers.CharField(required=False, allow_blank=True)
    class Meta:
        model = Profile
        fields = ['full_name', 'avatar_url', 'bio', 'website', 'location']

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        

        instance.save()

        if user_data:
            user = instance.user
            full_name = user_data.get('full_name')
            for attr, value in user_data.items():
                setattr(user, attr, value)
            user.save()

        return instance
    
class AdminUserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'full_name','role','is_active','created_at',  'profile']
        read_only_fields = ['id', 'username', 'email', 'created_at']

class RoleUpdateSerializer(serializers.ModelSerializer):
    VALID_ROLES = ['admin', 'moderator', 'member']
    role = serializers.ChoiceField(choices=VALID_ROLES)

    class Meta:
        model = User
        fields = ['role']
        read_only_fields = ['id', 'username', 'email', 'full_name','is_active','created_at']

