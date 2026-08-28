import io
import os
import secrets
from functools import lru_cache

import numpy as np
import torch
import torchvision
import torchxrayvision as xrv
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from PIL import Image

app = FastAPI(title='DockAI X-ray research inference service', version='0.1.0')


@lru_cache(maxsize=1)
def get_model():
    model = xrv.models.DenseNet(weights='densenet121-res224-all')
    model.eval()
    return model


def prepare_image(contents: bytes) -> torch.Tensor:
    try:
        image = Image.open(io.BytesIO(contents)).convert('L')
    except Exception as error:
        raise HTTPException(status_code=415, detail='Only readable PNG, JPEG, or compatible image files are supported.') from error
    image_array = np.asarray(image).astype(np.float32)
    image_array = xrv.datasets.normalize(image_array, image_array.max(), image_array.min())
    image_array = xrv.datasets.XRayCenterCrop()(image_array)
    image_array = xrv.datasets.XRayResizer(224)(image_array)
    return torch.from_numpy(image_array).unsqueeze(0)


@app.get('/health')
def health():
    return {'status': 'ok', 'model': 'densenet121-res224-all', 'mode': 'research'}


@app.post('/predict')
async def predict(file: UploadFile = File(...), authorization: str | None = Header(default=None)):
    configured_key = os.getenv('MODEL_API_KEY')
    if configured_key and not secrets.compare_digest(authorization or '', f'Bearer {configured_key}'):
        raise HTTPException(status_code=401, detail='Invalid model service credentials.')
    if not file.content_type or not file.content_type.startswith('image/'):
        raise HTTPException(status_code=415, detail='This research endpoint currently accepts image files only, not DICOM.')
    image_tensor = prepare_image(await file.read())
    with torch.no_grad():
        output = get_model()(image_tensor)[0]
    probabilities = torch.sigmoid(output).tolist()
    labels = get_model().pathologies
    findings = [
        {'label': label, 'description': f'Research model score for {label}.', 'confidence': round(score * 100, 2)}
        for label, score in sorted(zip(labels, probabilities), key=lambda pair: pair[1], reverse=True)[:5]
    ]
    top_finding = findings[0] if findings else {'label': 'No output', 'confidence': 0}
    return {
        'status': 'analyzed',
        'model': 'TorchXRayVision densenet121-res224-all',
        'confidence': top_finding['confidence'],
        'assessment': f"Research signal: {top_finding['label']}",
        'findings': findings,
        'clinical_use': False,
    }
