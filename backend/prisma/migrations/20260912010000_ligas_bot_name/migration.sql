-- Nombre a mostrar del bot. Nullable: los participantes reales no lo usan
-- (su nombre público, cuando exista, sale del perfil de usuario).
ALTER TABLE `league_participants` ADD COLUMN `botName` VARCHAR(191) NULL;
