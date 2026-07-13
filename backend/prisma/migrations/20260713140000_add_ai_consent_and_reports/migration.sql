-- AlterTable
ALTER TABLE `users` ADD COLUMN `aiConsent` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `aiConsentAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `ai_reports` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `inputText` TEXT NOT NULL,
    `output` JSON NULL,
    `reason` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_reports_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ai_reports` ADD CONSTRAINT `ai_reports_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
