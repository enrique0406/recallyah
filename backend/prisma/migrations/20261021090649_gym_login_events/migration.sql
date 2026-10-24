-- CreateTable
CREATE TABLE `gym_login_events` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `staffId` VARCHAR(191) NOT NULL,
    `ip` VARCHAR(64) NULL,
    `userAgent` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `gym_login_events_gymId_createdAt_idx`(`gymId`, `createdAt`),
    INDEX `gym_login_events_staffId_createdAt_idx`(`staffId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `gym_login_events` ADD CONSTRAINT `gym_login_events_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_login_events` ADD CONSTRAINT `gym_login_events_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `gym_staff`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
