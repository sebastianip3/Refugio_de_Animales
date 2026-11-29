BEGIN;

-- Cabaña se reemplaza por Parcela (las solicitudes que decían Cabaña quedan como Parcela)
ALTER TYPE "TipoVivienda" RENAME VALUE 'CABANA' TO 'PARCELA';

-- El tipo de vivienda pasa a ser obligatorio.
-- Las solicitudes antiguas que no lo indicaron quedan como "Casa con patio"
UPDATE "adopciones" SET "tipoVivienda" = 'CASA_CON_PATIO' WHERE "tipoVivienda" IS NULL;
ALTER TABLE "adopciones" ALTER COLUMN "tipoVivienda" SET NOT NULL;

-- "Otras mascotas" pasa de texto libre a Sí/No (obligatorio) + cantidad (1 a 50).
-- Las solicitudes antiguas quedan con "No"
ALTER TABLE "adopciones" ADD COLUMN "tieneOtrasMascotas" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "adopciones" ALTER COLUMN "tieneOtrasMascotas" DROP DEFAULT;
ALTER TABLE "adopciones" ADD COLUMN "cantidadOtrasMascotas" INTEGER;
ALTER TABLE "adopciones" DROP COLUMN "otrasMascotas";

-- Si tiene otras mascotas, la cantidad va de 1 a 50; si no tiene, la cantidad queda vacía
ALTER TABLE "adopciones" ADD CONSTRAINT "adopciones_cantidad_otras_mascotas_check" CHECK (
  ("tieneOtrasMascotas" AND "cantidadOtrasMascotas" BETWEEN 1 AND 50)
  OR (NOT "tieneOtrasMascotas" AND "cantidadOtrasMascotas" IS NULL)
);

COMMIT;
