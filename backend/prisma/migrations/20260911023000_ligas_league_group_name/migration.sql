-- Nombre de liga privada. Nullable: los grupos globales no tienen nombre;
-- el use case exige name cuando type=private.
ALTER TABLE `league_groups` ADD COLUMN `name` VARCHAR(191) NULL;
