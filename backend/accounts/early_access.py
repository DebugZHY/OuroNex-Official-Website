import logging
from datetime import timedelta


from django import forms

from django.core.mail import EmailMessage
from django.db import transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_POST

from .models import EarlyAccessRequest


CONTACT_MAILBOX = 'contact@ouronex.ai'
logger = logging.getLogger(__name__)


def notify_contact(application_id):
    status = EarlyAccessRequest.MailStatus
    now = timezone.now()
    row = EarlyAccessRequest.objects.filter(pk=application_id)
    retryable = Q(mail_status__in=[status.PENDING, status.FAILED]) | Q(
        mail_status=status.SENDING, mail_attempt_at__lt=now - timedelta(minutes=10))
    if not row.filter(retryable).update(mail_status=status.SENDING, mail_attempt_at=now):
        return False

    entry = row.get()
    body = '\n'.join(f'{label}: {value or "—"}' for label, value in (
        ('Name', entry.name), ('Email', entry.email), ('Organisation', entry.organisation),
        ('Telephone', entry.phone), ('Role', entry.role), ('Team size', entry.team), ('Notes', entry.notes),
    ))
    try:
        accepted = EmailMessage(
            subject=f'SIDA early access request #{entry.pk}', body=body,
            from_email=CONTACT_MAILBOX, to=[CONTACT_MAILBOX], reply_to=[entry.email],
        ).send() == 1
    except (OSError, ValueError):
        accepted = False
    row.filter(mail_status=status.SENDING, mail_attempt_at=now).update(
        mail_status=status.ACCEPTED if accepted else status.FAILED)
    if not accepted:
        logger.warning('Early access email was not accepted for request %s.', application_id)
    return accepted


class EarlyAccessForm(forms.ModelForm):
    class Meta:
        model = EarlyAccessRequest
        fields = ('name', 'email', 'organisation', 'phone', 'role', 'team', 'notes')


@require_POST
def submit_early_access(request):
    form = EarlyAccessForm(request.POST)
    if not form.is_valid():
        return JsonResponse({'errors': form.errors}, status=400)
    entry = form.save(commit=False)
    entry.mail_status = EarlyAccessRequest.MailStatus.PENDING
    entry.save()
    transaction.on_commit(lambda: notify_contact(entry.pk), robust=True)
    return JsonResponse({'ok': True})
