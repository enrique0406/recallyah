-- Lectores y eventos de /historia. No toca users.

CREATE TABLE `story_readers` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `termsAcceptedAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `story_readers_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `story_events` (
    `id` VARCHAR(191) NOT NULL,
    `readerId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `payload` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `story_events_type_createdAt_idx`(`type`, `createdAt`),
    INDEX `story_events_readerId_createdAt_idx`(`readerId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `story_events` ADD CONSTRAINT `story_events_readerId_fkey` FOREIGN KEY (`readerId`) REFERENCES `story_readers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
