-- El feed del gecko dejaba congelados los números (`params`) en el momento de
-- emitir y los re-mostraba tal cual durante todo el día: si el usuario borraba o
-- completaba hábitos entre medio, el toast mentía ("te faltan 5" con 1 hábito).
--
-- `subjectItemId`: hábito al que se refiere el aviso (habit_counter / streak_saver
--   / morning). Sin FK a propósito: el item puede quedar como tombstone y igual
--   queremos poder mirar que ya no está para descartar el evento.
-- `supersededAt`: el aviso dejó de aplicar (hábito borrado, día ya completo,
--   puntos ya alcanzados...). No se entrega ni se vuelve a mostrar; no se borra.
ALTER TABLE `notification_events` ADD COLUMN `subjectItemId` VARCHAR(191) NULL;
ALTER TABLE `notification_events` ADD COLUMN `supersededAt` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `notification_events_userId_supersededAt_idx` ON `notification_events`(`userId`, `supersededAt`);
