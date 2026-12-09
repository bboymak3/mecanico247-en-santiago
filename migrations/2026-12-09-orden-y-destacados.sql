-- Aplicado en producción (generico_db) el 2026-12-09.
-- Orden manual de negocios (sort_order, 1 = primero) y destacados (badge + botón WhatsApp).
ALTER TABLE EnsanMeca_businesses ADD COLUMN sort_order INTEGER DEFAULT 999;
UPDATE EnsanMeca_businesses SET sort_order = CASE slug
  WHEN 'mecanico-a-domicilio-247' THEN 1
  WHEN 'electro-mecanico-a-domicilio' THEN 2
  WHEN 'gruas-en-santiago' THEN 3
  WHEN 'laminas-de-seguridad' THEN 4
  WHEN 'optimuscarscl-tienda' THEN 5
  WHEN 'llanocar-cl-mecanico-a-domicilio' THEN 6
  WHEN 'dr-mecanico-automotriz' THEN 7
  WHEN 'car-wash-hn-autolavado-en-santiago' THEN 8
  WHEN 'tapizado-de-volantes' THEN 9
  ELSE 999 END,
  featured = CASE WHEN slug IN ('mecanico-a-domicilio-247','electro-mecanico-a-domicilio','gruas-en-santiago') THEN 1 ELSE 0 END;
