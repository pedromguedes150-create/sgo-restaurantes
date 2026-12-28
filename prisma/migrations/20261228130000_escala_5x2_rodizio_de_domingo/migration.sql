-- Escala 5x2 com rodizio de domingo (v1.257.0). ADITIVA: um valor de enum e
-- duas colunas opcionais. Nenhuma linha existente muda.
ALTER TYPE "OffMode" ADD VALUE IF NOT EXISTS 'FIXED_PLUS_SUNDAY_ROTATION';

ALTER TABLE "employee_schedules"
  ADD COLUMN "sundayRefDate" TIMESTAMP(3),
  ADD COLUMN "rotationMask"  TEXT;
