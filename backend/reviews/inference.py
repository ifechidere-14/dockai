import json
import os
from urllib import request


def analyze_study(uploaded_file):
    """Call the configured inference service without inventing clinical findings."""
    inference_url = os.getenv('INFERENCE_API_URL')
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
    request_body = request.Request(
        inference_url,
        data=payload,
        headers={'Content-Type': uploaded_file.content_type or 'application/octet-stream'},
        method='POST',
    )
    try:
        with request.urlopen(request_body, timeout=30) as response:
            result = json.loads(response.read().decode('utf-8'))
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
