-- AlterTable: agregamos `source` como NULLABLE primero para poder rellenar las
-- filas existentes (todas apple/google reales, hoy sin excepción) antes de
-- exigir NOT NULL. Sin este paso intermedio, la migración fallaría contra una
-- tabla con datos.
ALTER TABLE `subscriptions` ADD COLUMN `source` ENUM('apple', 'google', 'manual') NULL;

-- Backfill: toda fila existente vino de una tienda real, así que `source` copia
-- `platform` 1 a 1. El ELSE 'manual' es solo una red de seguridad (no debería
-- haber ningún otro valor de `platform` a esta altura).
UPDATE `subscriptions`
SET `source` = CASE
  WHEN `platform` = 'google' THEN 'google'
  WHEN `platform` = 'apple' THEN 'apple'
  ELSE 'manual'
END
WHERE `source` IS NULL;

-- AlterTable: ahora sí, NOT NULL.
ALTER TABLE `subscriptions` MODIFY COLUMN `source` ENUM('apple', 'google', 'manual') NOT NULL;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `adminId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(32) NOT NULL,
    `targetUserId` VARCHAR(191) NOT NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_targetUserId_createdAt_idx`(`targetUserId`, `createdAt`),
    INDEX `audit_logs_adminId_createdAt_idx`(`adminId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
