-- Aplicado en producción (generico_db) el 2026-12-09.
-- Deja solo categorías automotrices: se eliminan las del directorio genérico original.
-- Todas tenían 0 negocios asociados al momento de borrarlas.
DELETE FROM EnsanMeca_categories WHERE slug IN (
  'medicina-servicio-medico','barberias','restaurantes','panaderias','salones-de-belleza',
  'spad-de-unas','tatoo-studio','farmacias','ropa-y-moda','colegios','academias','hoteles',
  'posadas','abogados','contadores','constructoras','ferreterias','plomeria','limpieza-a-domicilio'
);
