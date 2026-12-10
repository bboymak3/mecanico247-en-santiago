-- Reseñas de Google por taller. YA APLICADA en D1.
CREATE TABLE IF NOT EXISTS EnsanMeca_google_reviews (business_id INTEGER PRIMARY KEY, data TEXT NOT NULL, fetched_at INTEGER NOT NULL);
ALTER TABLE EnsanMeca_businesses ADD COLUMN google_place_id TEXT;
ALTER TABLE EnsanMeca_businesses ADD COLUMN google_review_url TEXT; -- ya aplicada
ALTER TABLE EnsanMeca_businesses ADD COLUMN google_profile_url TEXT; -- ya aplicada
ALTER TABLE EnsanMeca_businesses ADD COLUMN google_rating REAL; -- ya aplicada
ALTER TABLE EnsanMeca_businesses ADD COLUMN google_review_count INTEGER; -- ya aplicada
ALTER TABLE EnsanMeca_businesses ADD COLUMN google_rating_date TEXT; -- ya aplicada
