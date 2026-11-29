-- La descripcion de jornadas existentes queda vacia hasta que se editen.
-- No se modifican ni eliminan inscripciones, fechas ni cupos.
ALTER TABLE "jornadas_esterilizacion"
  ADD COLUMN "descripcion" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "publicado" BOOLEAN NOT NULL DEFAULT false;

-- Conservar en la vista publica las jornadas futuras que ya tenian
-- las inscripciones abiertas al ejecutar esta migracion.
UPDATE "jornadas_esterilizacion"
SET "publicado" = true
WHERE "activa" = true AND "fecha" > CURRENT_TIMESTAMP;
