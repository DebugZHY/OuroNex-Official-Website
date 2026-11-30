from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('accounts', '0005_password_reset_code')]

    operations = [
        migrations.CreateModel(
            name='RegistrationEmailCode',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('email', models.EmailField(max_length=254, unique=True)),
                ('digest', models.CharField(max_length=64)),
                ('issued_at', models.DateTimeField()),
                ('attempts', models.PositiveSmallIntegerField(default=0)),
            ],
        ),
    ]
