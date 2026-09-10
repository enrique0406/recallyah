-- Duración opcional por repetición (habits/rutinas con cronómetro) y sesión
-- de cuenta regresiva persistida en la completion del día.
--
-- Sin esto el móvil guarda `repDurationMin` / `timerEndsAt` y el API los tira
-- (forbidNonWhitelisted) o no los devuelve en GET /data.
ALTER TABLE `items` ADD COLUMN `repDurationMin` INTEGER NULL;
ALTER TABLE `completions` ADD COLUMN `timerEndsAt` DATETIME(3) NULL;

-- Buscar el cronómetro activo/vencido de un usuario (un solo timer a la vez,
-- y cierre diferido en GET /data si el cliente no reabrió la app).
CREATE INDEX `completions_userId_timerEndsAt_idx` ON `completions`(`userId`, `timerEndsAt`);
