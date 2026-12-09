-- Aplicado en producción (generico_db) el 2026-12-09.
-- Fusiona categorías duplicadas en una sola canónica y reasigna los negocios.
UPDATE EnsanMeca_businesses SET categoria_slug = 'autolavado'          WHERE categoria_slug IN ('auto-lavado','autolavado-carwash','lavaderos-de-autos');
UPDATE EnsanMeca_businesses SET categoria_slug = 'tapizado-volantes'   WHERE categoria_slug = 'tapizado-de-volantes';
UPDATE EnsanMeca_businesses SET categoria_slug = 'mecanico-domicilio'  WHERE categoria_slug = 'mecanico-a-domicilio';
UPDATE EnsanMeca_businesses SET categoria_slug = 'taller-mecanico'     WHERE categoria_slug = 'talleres-mecanicos';
UPDATE EnsanMeca_categories SET name = 'Autolavado' WHERE slug = 'autolavado';
DELETE FROM EnsanMeca_categories WHERE slug IN ('auto-lavado','autolavado-carwash','lavaderos-de-autos','tapizado-de-volantes','mecanico-a-domicilio','talleres-mecanicos');
