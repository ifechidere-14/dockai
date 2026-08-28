from django.db import models

class Study(models.Model):
    PRIORITY_CHOICES = [('routine', 'Routine'), ('urgent', 'Urgent'), ('stat', 'STAT')]
    patient_name = models.CharField(max_length=160)
    patient_id = models.CharField(max_length=64, unique=True)
    modality = models.CharField(max_length=80, default='Chest PA')
    age = models.PositiveSmallIntegerField()
    priority = models.CharField(max_length=12, choices=PRIORITY_CHOICES, default='routine')
    assigned_to = models.CharField(max_length=160, default='Dr. Jordan Chen')
    image = models.FileField(upload_to='studies/', blank=True, null=True)
    status = models.CharField(max_length=24, default='pending')
    model_confidence = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    primary_assessment = models.CharField(max_length=160, blank=True)
    findings = models.JSONField(default=list)
    clinical_notes = models.TextField(blank=True)
    draft_report = models.TextField(blank=True)
    reviewed_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.patient_id} - {self.patient_name}'


class StudyEvent(models.Model):
    study = models.ForeignKey(Study, on_delete=models.CASCADE, related_name='events')
    event_type = models.CharField(max_length=32)
    message = models.CharField(max_length=240)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
