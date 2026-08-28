from django.db import models

class Study(models.Model):
    patient_name = models.CharField(max_length=160)
    patient_id = models.CharField(max_length=64, unique=True)
    modality = models.CharField(max_length=80, default='Chest PA')
    age = models.PositiveSmallIntegerField()
    image = models.FileField(upload_to='studies/', blank=True, null=True)
    status = models.CharField(max_length=24, default='pending')
    model_confidence = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    primary_assessment = models.CharField(max_length=160, blank=True)
    findings = models.JSONField(default=list)
    reviewed_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.patient_id} - {self.patient_name}'
