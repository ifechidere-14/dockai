import json
import uuid
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from .models import Study
from .inference import analyze_study


def serialize(study):
    return {
        'id': study.id, 'patient_name': study.patient_name, 'patient_id': study.patient_id,
        'modality': study.modality, 'age': study.age, 'status': study.status,
        'model_confidence': float(study.model_confidence), 'primary_assessment': study.primary_assessment,
        'findings': study.findings, 'created_at': study.created_at.isoformat(),
    }


def health(request):
    return JsonResponse({'status': 'ok', 'service': 'dockai-api'})


@csrf_exempt
def study_list(request):
    if request.method == 'POST':
        uploaded_file = request.FILES.get('image')
        if not uploaded_file:
            return JsonResponse({'error': 'An image or DICOM file is required.'}, status=400)
        study = Study.objects.create(
            patient_name=request.POST.get('patient_name', 'Uploaded patient'),
            patient_id=request.POST.get('patient_id', f'DK-{uuid.uuid4().hex[:8].upper()}'),
            modality=request.POST.get('modality', 'Chest X-ray'),
            age=int(request.POST.get('age', 0) or 0),
            image=uploaded_file,
            status='analyzing',
            primary_assessment='Analysis in progress',
        )
        result = analyze_study(uploaded_file)
        study.status = result['status']
        study.model_confidence = result['confidence']
        study.primary_assessment = result['assessment']
        study.findings = result['findings']
        study.save(update_fields=['status', 'model_confidence', 'primary_assessment', 'findings'])
        return JsonResponse(serialize(study), status=201)
    if request.method != 'GET':
        return JsonResponse({'error': 'Method not allowed'}, status=405)
    return JsonResponse({'studies': [serialize(study) for study in Study.objects.all()]})


@csrf_exempt
def study_detail(request, study_id):
    study = get_object_or_404(Study, id=study_id)
    if request.method == 'GET':
        return JsonResponse(serialize(study))
    if request.method == 'PATCH':
        payload = json.loads(request.body or '{}')
        if payload.get('status') in {'reviewed', 'escalated', 'pending'}:
            study.status = payload['status']
            study.reviewed_at = timezone.now() if payload['status'] != 'pending' else None
            study.save(update_fields=['status', 'reviewed_at'])
        return JsonResponse(serialize(study))
    return JsonResponse({'error': 'Method not allowed'}, status=405)
