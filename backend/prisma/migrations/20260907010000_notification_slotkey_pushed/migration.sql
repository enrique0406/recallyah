-- Continúa 20260906130000_notification_event_revalidation.
--
-- `slotKey` = "YYYY-MM-DD:slot" (hora local). El único (userId, slotKey) impide el
-- duplicado por carrera: dos polls simultáneos computan el mismo slot, los dos
-- llaman a recordEvent, y el segundo choca con P2002. Además, un slot solo puede
-- emitir una vez al día. NULL = sin dedupe (forceSlot de dev, filas viejas); MySQL
-- permite varios NULL en un índice único.
--
-- `pushedAt`: el aviso salió como push a algún dispositivo → el feed in-app no lo
-- muestra como toast (el usuario ya lo recibió). Null = no llegó a ningún lado, el
-- toast queda de respaldo.
ALTER TABLE `notification_events` ADD COLUMN `slotKey` VARCHAR(32) NULL;
ALTER TABLE `notification_events` ADD COLUMN `pushedAt` DATETIME(3) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `notification_events_userId_slotKey_key` ON `notification_events`(`userId`, `slotKey`);
