from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name='Study',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('patient_name', models.CharField(max_length=160)),
                ('patient_id', models.CharField(max_length=64, unique=True)),
                ('modality', models.CharField(default='Chest PA', max_length=80)),
                ('age', models.PositiveSmallIntegerField()),
                ('image', models.FileField(blank=True, null=True, upload_to='studies/')),
                ('status', models.CharField(default='pending', max_length=24)),
                ('model_confidence', models.DecimalField(decimal_places=2, default=0, max_digits=5)),
                ('primary_assessment', models.CharField(blank=True, max_length=160)),
                ('findings', models.JSONField(default=list)),
                ('reviewed_at', models.DateTimeField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={'ordering': ['-created_at']},
        ),
    ]
