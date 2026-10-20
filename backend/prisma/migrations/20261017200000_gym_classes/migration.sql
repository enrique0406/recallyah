-- CreateTable
CREATE TABLE `gym_class_configs` (
    `gymId` VARCHAR(191) NOT NULL,
    `fields` JSON NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`gymId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_classes` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `description` VARCHAR(1000) NULL,
    `instructor` VARCHAR(120) NULL,
    `location` VARCHAR(120) NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `durationMin` INTEGER NOT NULL DEFAULT 60,
    `capacity` INTEGER NULL,
    `audience` VARCHAR(16) NOT NULL DEFAULT 'all',
    `fields` JSON NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'draft',
    `publishedAt` DATETIME(3) NULL,
    `createdByEmail` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `gym_classes_gymId_startsAt_idx`(`gymId`, `startsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_class_recipients` (
    `id` VARCHAR(191) NOT NULL,
    `classId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,

    INDEX `gym_class_recipients_memberId_idx`(`memberId`),
    UNIQUE INDEX `gym_class_recipients_classId_memberId_key`(`classId`, `memberId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_class_responses` (
    `id` VARCHAR(191) NOT NULL,
    `classId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(12) NOT NULL,
    `answers` JSON NULL,
    `companion` BOOLEAN NOT NULL DEFAULT false,
    `reminderMin` INTEGER NULL,
    `remindedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `gym_class_responses_classId_status_idx`(`classId`, `status`),
    INDEX `gym_class_responses_userId_idx`(`userId`),
    UNIQUE INDEX `gym_class_responses_classId_userId_key`(`classId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `gym_classes` ADD CONSTRAINT `gym_classes_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_class_recipients` ADD CONSTRAINT `gym_class_recipients_classId_fkey` FOREIGN KEY (`classId`) REFERENCES `gym_classes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_class_responses` ADD CONSTRAINT `gym_class_responses_classId_fkey` FOREIGN KEY (`classId`) REFERENCES `gym_classes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_class_responses` ADD CONSTRAINT `gym_class_responses_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
