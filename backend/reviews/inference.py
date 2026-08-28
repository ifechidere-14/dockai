import json
import os
import uuid
from urllib import request
from urllib.error import HTTPError


def analyze_study(uploaded_file):
    """Call the configured inference service without inventing clinical findings."""
    inference_url = os.getenv('INFERENCE_API_URL', '').rstrip('/')
    if not inference_url:
        return {
            'status': 'model_unavailable',
            'confidence': 0,
            'assessment': 'Validated model not configured',
            'findings': [{
                'label': 'Analysis unavailable',
                'description': 'Configure a validated X-ray inference service before clinical use.',
                'confidence': 0,
            }],
        }

    payload = uploaded_file.read()
    uploaded_file.seek(0)
    boundary = f'----DockAI{uuid.uuid4().hex}'
    filename = os.path.basename(uploaded_file.name or 'study-image')
    content_type = uploaded_file.content_type or 'application/octet-stream'
    multipart_body = (
        f'--{boundary}\r\n'
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f'Content-Type: {content_type}\r\n\r\n'
    ).encode('utf-8') + payload + f'\r\n--{boundary}--\r\n'.encode('utf-8')
    headers = {'Content-Type': f'multipart/form-data; boundary={boundary}'}
    model_api_key = os.getenv('MODEL_API_KEY')
    if model_api_key:
        headers['Authorization'] = f'Bearer {model_api_key}'
    request_body = request.Request(
        f'{inference_url}/predict' if not inference_url.endswith('/predict') else inference_url,
        data=multipart_body,
        headers=headers,
        method='POST',
    )
    try:
        with request.urlopen(request_body, timeout=30) as response:
            result = json.loads(response.read().decode('utf-8'))
    except HTTPError as error:
        try:
            detail = error.read().decode('utf-8')
        except Exception:
            detail = str(error)
        return {
            'status': 'inference_error',
            'confidence': 0,
            'assessment': 'Inference service rejected the image',
            'findings': [{
                'label': f'Inference request failed ({error.code})',
                'description': detail,
                'confidence': 0,
            }],
        }
    except Exception as error:
        return {
            'status': 'inference_error',
            'confidence': 0,
            'assessment': 'Inference service unavailable',
            'findings': [{
                'label': 'Analysis could not be completed',
                'description': str(error),
                'confidence': 0,
            }],
        }

    return {
        'status': 'analyzed',
        'confidence': float(result.get('confidence', 0)),
        'assessment': result.get('assessment', 'Model result requires clinician review'),
        'findings': result.get('findings', []),
    }
