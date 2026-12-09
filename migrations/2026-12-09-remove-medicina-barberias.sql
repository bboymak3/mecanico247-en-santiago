-- Aplicado en producción (generico_db) el 2026-12-09.
-- Desactiva categorías que no son automotrices; las oculta de home, /search y /api/categories.
UPDATE EnsanMeca_categories SET is_active = 0 WHERE slug IN ('medicina-servicio-medico', 'barberias');
-- Para revertir: UPDATE EnsanMeca_categories SET is_active = 1 WHERE slug IN ('medicina-servicio-medico', 'barberias');
