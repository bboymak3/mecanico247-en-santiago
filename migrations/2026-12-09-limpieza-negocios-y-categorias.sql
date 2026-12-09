-- Aplicado en producción (generico_db) el 2026-12-09.
-- Reasigna negocios de las categorías genéricas "Otro/Otros", elimina esas categorías
-- y normaliza datos de ubicación usados por el JSON-LD.
UPDATE EnsanMeca_businesses SET categoria_slug = 'electromecanico'      WHERE slug = 'electro-mecanico-a-domicilio';
UPDATE EnsanMeca_businesses SET categoria_slug = 'mecanico-domicilio'   WHERE slug = 'mecanico-a-domicilio-247';
UPDATE EnsanMeca_businesses SET categoria_slug = 'gruas'                WHERE slug = 'gruas-en-santiago';
UPDATE EnsanMeca_businesses SET categoria_slug = 'repuestos-accesorios' WHERE slug = 'laminas-de-seguridad';
DELETE FROM EnsanMeca_categories WHERE slug IN ('otro','otros');
UPDATE EnsanMeca_businesses SET region = 'Región Metropolitana', ciudad = 'Santiago', updated_at = datetime('now');
UPDATE EnsanMeca_businesses SET website = 'https://llanocar.cl' WHERE slug = 'llanocar-cl-mecanico-a-domicilio';
UPDATE EnsanMeca_businesses SET website = 'https://autolavadoensantiago.com' WHERE slug = 'car-wash-hn-autolavado-en-santiago';
UPDATE EnsanMeca_businesses SET name = 'DR MECANICO AUTOMOTRIZ' WHERE slug = 'dr-mecanico-automotriz';
UPDATE EnsanMeca_businesses SET name = 'Láminas de Seguridad' WHERE slug = 'laminas-de-seguridad';
