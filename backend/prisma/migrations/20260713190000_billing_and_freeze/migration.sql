-- AlterTable: de dónde viene el Pro.
ALTER TABLE `users` ADD COLUMN `proSource` VARCHAR(16) NULL;

-- Las cuentas que HOY son Pro lo son por activación self-serve (sin cobro): son
-- regalos, no compras. Marcarlas así evita que el cron de expiración les apague el
-- Pro cuando existan las suscripciones reales (no tienen nada que renovar).
UPDATE `users` SET `proSource` = 'grant' WHERE `isPro` = true;

-- AlterTable: congelamiento por downgrade (Pro → Free con exceso de items).
ALTER TABLE `items` ADD COLUMN `frozenAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `subscriptions` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `platform` VARCHAR(16) NOT NULL,
    `productId` VARCHAR(64) NOT NULL,
    `transactionId` VARCHAR(255) NOT NULL,
    `purchaseToken` VARCHAR(512) NOT NULL,
    `status` VARCHAR(24) NOT NULL,
    `expiresAt` DATETIME(3) NULL,
    `autoRenewing` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `subscriptions_transactionId_key`(`transactionId`),
    INDEX `subscriptions_userId_idx`(`userId`),
    INDEX `subscriptions_purchaseToken_idx`(`purchaseToken`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `subscriptions` ADD CONSTRAINT `subscriptions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
