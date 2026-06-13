-- AlterTable
ALTER TABLE `completions` ALTER COLUMN `completedAt` DROP DEFAULT;

-- Las filas creadas por la migración anterior se rellenaron con el DEFAULT
-- (timestamp del deploy), no con su hora real de completado. Se anulan: las
-- completions previas a este cambio se tratan como "sin hora" (= no antes de
-- mediodía). Las nuevas las llena el repositorio con la hora real.
UPDATE `completions` SET `completedAt` = NULL;
