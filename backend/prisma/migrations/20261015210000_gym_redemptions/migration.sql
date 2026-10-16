-- CreateTable
CREATE TABLE `gym_pro_redemptions` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `usedRoutines` BOOLEAN NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `gym_pro_redemptions_userId_key`(`userId`),
    INDEX `gym_pro_redemptions_gymId_idx`(`gymId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `gym_pro_redemptions` ADD CONSTRAINT `gym_pro_redemptions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
