import json
import uuid
from django.http import FileResponse, JsonResponse
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from .models import Study, StudyEvent
from .inference import analyze_study


def serialize(study):
    return {
        'id': study.id, 'patient_name': study.patient_name, 'patient_id': study.patient_id,
        'modality': study.modality, 'age': study.age, 'status': study.status,
        'priority': study.priority, 'assigned_to': study.assigned_to,
        'model_confidence': float(study.model_confidence), 'primary_assessment': study.primary_assessment,
        'findings': study.findings, 'clinical_notes': study.clinical_notes, 'draft_report': study.draft_report,
        'image_url': f'/api/studies/{study.id}/image/' if study.image else None,
        'created_at': study.created_at.isoformat(),
    }


def health(request):
    return JsonResponse({'status': 'ok', 'service': 'dockai-api'})


def require_clinician(request):
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Authentication required.'}, status=401)
    return None


@csrf_exempt
def auth_view(request):
    if request.method == 'GET':
        user = request.user
        return JsonResponse({'authenticated': user.is_authenticated, 'username': user.username if user.is_authenticated else None})
    payload = json.loads(request.body or '{}')
    action = payload.get('action')
    if action == 'logout':
        logout(request)
        return JsonResponse({'authenticated': False})
    if action == 'register':
        username = payload.get('username', '').strip()
        password = payload.get('password', '')
        if not username or len(password) < 8:
            return JsonResponse({'error': 'Username is required and password must contain at least 8 characters.'}, status=400)
        if User.objects.filter(username=username).exists():
            return JsonResponse({'error': 'That username is already registered.'}, status=409)
        user = User.objects.create_user(username=username, password=password)
        login(request, user)
        return JsonResponse({'authenticated': True, 'username': user.username}, status=201)
    user = authenticate(username=payload.get('username', ''), password=payload.get('password', ''))
    if not user:
        return JsonResponse({'error': 'Invalid username or password.'}, status=401)
    login(request, user)
    return JsonResponse({'authenticated': True, 'username': user.username})


@csrf_exempt
def study_list(request):
    access_error = require_clinician(request)
    if access_error:
        return access_error
    if request.method == 'POST':
        uploaded_file = request.FILES.get('image')
        if not uploaded_file:
            return JsonResponse({'error': 'An image or DICOM file is required.'}, status=400)
        study = Study.objects.create(
            patient_name=request.POST.get('patient_name', 'Uploaded patient'),
            patient_id=request.POST.get('patient_id', f'DK-{uuid.uuid4().hex[:8].upper()}'),
            modality=request.POST.get('modality', 'Chest X-ray'),
            age=int(request.POST.get('age', 0) or 0),
            priority=request.POST.get('priority', 'routine'),
            assigned_to=request.POST.get('assigned_to', 'Dr. Jordan Chen'),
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
        StudyEvent.objects.create(study=study, event_type='analysis', message='Study uploaded and analyzed')
        return JsonResponse(serialize(study), status=201)
    if request.method != 'GET':
        return JsonResponse({'error': 'Method not allowed'}, status=405)
    return JsonResponse({'studies': [serialize(study) for study in Study.objects.all()]})


@csrf_exempt
def study_detail(request, study_id):
    access_error = require_clinician(request)
    if access_error:
        return access_error
    study = get_object_or_404(Study, id=study_id)
    if request.method == 'GET':
        return JsonResponse(serialize(study))
    if request.method == 'PATCH':
        payload = json.loads(request.body or '{}')
        if payload.get('status') in {'reviewed', 'escalated', 'pending'}:
            study.status = payload['status']
            study.reviewed_at = timezone.now() if payload['status'] != 'pending' else None
            study.save(update_fields=['status', 'reviewed_at'])
            StudyEvent.objects.create(study=study, event_type=payload['status'], message=f"Study marked {payload['status']}")
        for field in ('priority', 'assigned_to', 'clinical_notes', 'draft_report'):
            if field in payload:
                setattr(study, field, payload[field])
        if any(field in payload for field in ('priority', 'assigned_to', 'clinical_notes', 'draft_report')):
            study.save(update_fields=[field for field in ('priority', 'assigned_to', 'clinical_notes', 'draft_report') if field in payload])
        return JsonResponse(serialize(study))
    return JsonResponse({'error': 'Method not allowed'}, status=405)


def study_image(request, study_id):
    access_error = require_clinician(request)
    if access_error:
        return access_error
    study = get_object_or_404(Study, id=study_id)
    if not study.image:
        return JsonResponse({'error': 'No image attached to this study.'}, status=404)
    return FileResponse(study.image.open('rb'), content_type='application/octet-stream')


def activity_list(request):
    access_error = require_clinician(request)
    if access_error:
        return access_error
    if request.method != 'GET':
        return JsonResponse({'error': 'Method not allowed'}, status=405)
    events = StudyEvent.objects.select_related('study')[:30]
    return JsonResponse({'events': [{
        'id': event.id,
        'event_type': event.event_type,
        'message': event.message,
        'study_id': event.study_id,
        'patient_name': event.study.patient_name,
        'created_at': event.created_at.isoformat(),
    } for event in events]})
