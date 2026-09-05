-- AlterTable
-- Tombstone para el borrado definitivo de items: NULL = vivo. DELETE /items/:id
-- deja de hacer un DELETE físico (que arrastraba completions/item_tags por el
-- ON DELETE CASCADE existente) y pasa a setear esta columna. Nada más cambia:
-- las filas de `completions` e `item_tags` de un item borrado quedan intactas.
ALTER TABLE `items` ADD COLUMN `deletedAt` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `items_userId_deletedAt_idx` ON `items`(`userId`, `deletedAt`);
