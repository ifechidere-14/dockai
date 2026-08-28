from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('reviews', '0001_initial')]
    operations = [
        migrations.AddField(model_name='study', name='priority', field=models.CharField(choices=[('routine', 'Routine'), ('urgent', 'Urgent'), ('stat', 'STAT')], default='routine', max_length=12)),
        migrations.AddField(model_name='study', name='assigned_to', field=models.CharField(default='Dr. Jordan Chen', max_length=160)),
        migrations.AddField(model_name='study', name='clinical_notes', field=models.TextField(blank=True)),
        migrations.AddField(model_name='study', name='draft_report', field=models.TextField(blank=True)),
    ]