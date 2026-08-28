# DockAI

Clinician-facing X-ray review workspace built with Next.js and Django.

## Run locally

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to your Retool PostgreSQL connection string locally. Keep it out of git.
2. Install Python dependencies: `python -m pip install -r backend/requirements.txt`.
3. Run `python backend/manage.py migrate` to provision the Retool database, then start the API with `python backend/manage.py runserver`.
4. Install frontend dependencies with `npm install`, then start it with `npm run dev`.

`backend/schema.sql` is an optional manual Retool provisioning script; use it instead of the Django migration, not in addition to it. The frontend currently includes realistic seeded presentation data and is ready to replace with `GET /api/studies/` and `PATCH /api/studies/:id/` calls. This tool is decision support only; clinical diagnosis must remain with a qualified clinician.

The current MVP includes live study loading, upload and inference status, searchable and filterable worklists, priority and assignment, notes, draft reports, text export, review/escalation actions, dynamic metrics, and persisted audit events.

## Deploy on Render Free

1. Push this repository to GitHub and create a Render Blueprint from `render.yaml`.
2. In the `dockai-api` service, set `DATABASE_URL` to your Retool PostgreSQL URL in Render’s environment settings. Do not commit it.
3. Deploy both services. The Blueprint uses the free plan, runs migrations at API startup, and exposes `/api/health/` as the health check.
4. If Render assigns different service URLs, update `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and `NEXT_PUBLIC_API_URL` in the service settings, then redeploy.

Free web services sleep when idle, so the first request after inactivity can take several seconds. The current UI uses presentation data; connect its study actions to the Django endpoints before using real patient data.

## Research Model Service

The Render Blueprint also defines `dockai-model`, a separate free Python service using TorchXRayVision's pretrained `densenet121-res224-all` research model. It accepts image uploads at `/predict`; the Django API calls it automatically after an upload and stores the returned findings.

TorchXRayVision downloads model weights during the first model request. The free Render service may be too small or slow for this PyTorch workload, and Render services sleep when idle. This model is research-only and is not approved for clinical diagnosis. DICOM files are not accepted by this initial adapter; use PNG or JPEG for experiments.
