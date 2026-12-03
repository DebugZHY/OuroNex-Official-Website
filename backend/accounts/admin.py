from django.contrib import admin
from .early_access import notify_contact
from .models import AuthToken, EarlyAccessRequest, Profile, Plan, Subscription, TokenUsage, TokenUsageRecord


@admin.register(EarlyAccessRequest)
class EarlyAccessRequestAdmin(admin.ModelAdmin):
    list_display = ['name', 'email', 'organisation', 'created_at', 'mail_status']
    list_filter = ['mail_status']
    ordering = ['-created_at', '-pk']
    search_fields = ['name', 'email', 'organisation', 'phone']
    readonly_fields = ['created_at', 'mail_status', 'mail_attempt_at']
    actions = ['retry_notifications']

    @admin.action(permissions=['change'], description='Retry unsent early access notifications')
    def retry_notifications(self, request, queryset):
        accepted = sum(notify_contact(pk) for pk in queryset.values_list('pk', flat=True))
        self.message_user(request, f'{accepted} notification(s) accepted by the mail backend.')


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'uid', 'phone', 'email_verified', 'created_at']
    search_fields = ['user__username', 'uid', 'phone']
    list_filter = ['email_verified']


@admin.register(Plan)
class PlanAdmin(admin.ModelAdmin):
    list_display = ['name', 'display_name', 'price_monthly', 'price_yearly', 'tokens_monthly', 'is_enterprise']
    list_filter = ['is_enterprise']


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ['user', 'plan', 'status', 'started_at', 'expires_at', 'tokens_remaining']
    list_filter = ['status', 'plan']
    search_fields = ['user__username']


@admin.register(TokenUsage)
class TokenUsageAdmin(admin.ModelAdmin):
    list_display = ['user', 'tokens_used', 'recorded_at']
    list_filter = ['recorded_at']
    search_fields = ['user__username']


@admin.register(TokenUsageRecord)
class TokenUsageRecordAdmin(admin.ModelAdmin):
    list_display = ['user', 'day', 'model', 'session_id', 'source', 'calls', 'updated_at']
    list_filter = ['day', 'model', 'source']
    search_fields = ['user__username', 'session_id', 'title']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(AuthToken)
class AuthTokenAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'created_at', 'expires_at', 'last_used_at', 'revoked_at']
    search_fields = ['user__username', 'user__email']
    fields = ['user', 'created_at', 'expires_at', 'last_used_at', 'revoked_at']
    readonly_fields = ['user', 'created_at', 'last_used_at', 'revoked_at']

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        # Preserve revocation and usage timestamps written by concurrent API requests.
        obj.save(update_fields=['expires_at'])
