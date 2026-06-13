-- AlterTable
ALTER TABLE `completions` ADD COLUMN `completedAt` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3);

-- AlterTable
ALTER TABLE `users` ADD COLUMN `characterId` VARCHAR(191) NULL,
    ADD COLUMN `locale` VARCHAR(191) NOT NULL DEFAULT 'es',
    ADD COLUMN `timezone` VARCHAR(191) NOT NULL DEFAULT 'America/Costa_Rica';

-- CreateTable
CREATE TABLE `notification_states` (
    `userId` VARCHAR(191) NOT NULL,
    `variantCursor` JSON NOT NULL,
    `pushesSentToday` INTEGER NOT NULL DEFAULT 0,
    `lastSlotDay` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_events` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `variant` VARCHAR(191) NOT NULL,
    `characterId` VARCHAR(191) NULL,
    `i18nKey` VARCHAR(191) NOT NULL,
    `params` JSON NULL,
    `sentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `openedAt` DATETIME(3) NULL,

    INDEX `notification_events_userId_openedAt_idx`(`userId`, `openedAt`),
    INDEX `notification_events_userId_sentAt_idx`(`userId`, `sentAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_skins` (
    `userId` VARCHAR(191) NOT NULL,
    `skin` VARCHAR(191) NOT NULL,
    `unlockedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`userId`, `skin`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `notification_states` ADD CONSTRAINT `notification_states_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_events` ADD CONSTRAINT `notification_events_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_skins` ADD CONSTRAINT `user_skins_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
