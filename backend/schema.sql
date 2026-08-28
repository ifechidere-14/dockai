-- Run this in Retool Database if you want to provision the table before Django migrations.
CREATE TABLE IF NOT EXISTS reviews_study (
  id BIGSERIAL PRIMARY KEY,
  patient_name VARCHAR(160) NOT NULL,
  patient_id VARCHAR(64) UNIQUE NOT NULL,
  modality VARCHAR(80) NOT NULL DEFAULT 'Chest PA',
  age SMALLINT NOT NULL CHECK (age >= 0),
  image VARCHAR(255),
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  model_confidence NUMERIC(5,2) NOT NULL DEFAULT 0,
  primary_assessment VARCHAR(160) NOT NULL DEFAULT '',
  findings JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE reviews_study ADD COLUMN IF NOT EXISTS priority VARCHAR(12) NOT NULL DEFAULT 'routine';
ALTER TABLE reviews_study ADD COLUMN IF NOT EXISTS assigned_to VARCHAR(160) NOT NULL DEFAULT 'Dr. Jordan Chen';
ALTER TABLE reviews_study ADD COLUMN IF NOT EXISTS clinical_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE reviews_study ADD COLUMN IF NOT EXISTS draft_report TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS reviews_studyevent (
  id BIGSERIAL PRIMARY KEY,
  study_id BIGINT NOT NULL REFERENCES reviews_study(id) ON DELETE CASCADE,
  event_type VARCHAR(32) NOT NULL,
  message VARCHAR(240) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS reviews_study_status_idx ON reviews_study(status);
CREATE INDEX IF NOT EXISTS reviews_study_created_idx ON reviews_study(created_at DESC);
