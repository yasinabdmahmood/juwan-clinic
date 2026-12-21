from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Department, User


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ["id", "name_en", "name_ar", "is_active"]


class MeSerializer(serializers.ModelSerializer):
    departments = DepartmentSerializer(many=True, read_only=True)
    sees_all_departments = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "email", "phone",
                  "role", "departments", "sees_all_departments"]
        read_only_fields = fields


class UserSerializer(serializers.ModelSerializer):
    department_ids = serializers.PrimaryKeyRelatedField(
        source="departments", queryset=Department.objects.all(), many=True, required=False
    )
    password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "email", "phone",
                  "role", "department_ids", "is_active", "password", "last_login"]
        read_only_fields = ["last_login"]

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": "A password is required for new users."})
        return attrs

    def create(self, validated_data):
        departments = validated_data.pop("departments", [])
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        user.departments.set(departments)
        return user

    def update(self, instance, validated_data):
        departments = validated_data.pop("departments", None)
        password = validated_data.pop("password", None)
        for k, v in validated_data.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        instance.save()
        if departments is not None:
            instance.departments.set(departments)
        return instance


class SetPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True)

    def validate_password(self, value):
        validate_password(value)
        return value
