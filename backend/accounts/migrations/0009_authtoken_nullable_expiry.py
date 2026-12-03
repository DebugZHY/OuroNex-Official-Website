from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('accounts', '0008_early_access_mail_tracking')]

    operations = [
        migrations.AlterField(
            model_name='authtoken',
            name='expires_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
