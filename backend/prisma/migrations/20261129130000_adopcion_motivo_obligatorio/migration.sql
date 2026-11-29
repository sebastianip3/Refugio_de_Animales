BEGIN;

-- Las solicitudes antiguas sin motivo (o con menos de 3 caracteres) quedan como "No indicado"
UPDATE "adopciones" SET "motivo" = 'No indicado'
WHERE "motivo" IS NULL OR char_length(btrim("motivo")) < 3;

-- El motivo pasa a ser obligatorio, de 3 a 300 caracteres
ALTER TABLE "adopciones" ALTER COLUMN "motivo" SET NOT NULL;
ALTER TABLE "adopciones" ALTER COLUMN "motivo" TYPE VARCHAR(300);
ALTER TABLE "adopciones" ADD CONSTRAINT "adopciones_motivo_largo_check"
  CHECK (char_length(btrim("motivo")) >= 3);

COMMIT;
