-- Panel de gimnasio: 12 tablas nuevas (gyms, gym_*). No toca ninguna tabla existente.

-- CreateTable
CREATE TABLE `gyms` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `location` VARCHAR(191) NULL,
    `ownerName` VARCHAR(191) NULL,
    `ownerPhone` VARCHAR(191) NULL,
    `managerName` VARCHAR(191) NULL,
    `managerPhone` VARCHAR(191) NULL,
    `timezone` VARCHAR(191) NOT NULL DEFAULT 'America/Costa_Rica',
    `qrToken` VARCHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `disabledAt` DATETIME(3) NULL,

    UNIQUE INDEX `gyms_qrToken_key`(`qrToken`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_staff` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `role` ENUM('OWNER', 'MANAGER', 'TRAINER') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `removedAt` DATETIME(3) NULL,

    INDEX `gym_staff_email_idx`(`email`),
    UNIQUE INDEX `gym_staff_gymId_email_key`(`gymId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_members` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NULL,
    `birthDate` VARCHAR(10) NULL,
    `emergencyName` VARCHAR(191) NULL,
    `emergencyPhone` VARCHAR(191) NULL,
    `startDate` VARCHAR(10) NOT NULL,
    `dueDate` VARCHAR(10) NOT NULL,
    `notes` TEXT NULL,
    `leaveDate` VARCHAR(10) NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `gym_members_gymId_dueDate_idx`(`gymId`, `dueDate`),
    INDEX `gym_members_email_idx`(`email`),
    UNIQUE INDEX `gym_members_gymId_email_key`(`gymId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_payments` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `prevDueDate` VARCHAR(10) NOT NULL,
    `newDueDate` VARCHAR(10) NOT NULL,
    `createdByEmail` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `undoneAt` DATETIME(3) NULL,

    INDEX `gym_payments_memberId_createdAt_idx`(`memberId`, `createdAt`),
    INDEX `gym_payments_gymId_createdAt_idx`(`gymId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_exercises` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `muscleGroup` ENUM('CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'CARDIO') NOT NULL,
    `mediaUrl` VARCHAR(1024) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deletedAt` DATETIME(3) NULL,

    INDEX `gym_exercises_gymId_muscleGroup_idx`(`gymId`, `muscleGroup`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_routines` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `isTemplate` BOOLEAN NOT NULL DEFAULT true,
    `sourceId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `archivedAt` DATETIME(3) NULL,

    INDEX `gym_routines_gymId_isTemplate_archivedAt_idx`(`gymId`, `isTemplate`, `archivedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_routine_blocks` (
    `id` VARCHAR(191) NOT NULL,
    `routineId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `order` INTEGER NOT NULL DEFAULT 0,

    INDEX `gym_routine_blocks_routineId_order_idx`(`routineId`, `order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_block_exercises` (
    `id` VARCHAR(191) NOT NULL,
    `blockId` VARCHAR(191) NOT NULL,
    `exerciseId` VARCHAR(191) NOT NULL,
    `order` INTEGER NOT NULL DEFAULT 0,
    `sets` INTEGER NOT NULL DEFAULT 3,
    `reps` INTEGER NOT NULL DEFAULT 12,
    `restSec` INTEGER NOT NULL DEFAULT 60,
    `note` VARCHAR(500) NULL,

    INDEX `gym_block_exercises_blockId_order_idx`(`blockId`, `order`),
    INDEX `gym_block_exercises_exerciseId_idx`(`exerciseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_routine_assignments` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `routineId` VARCHAR(191) NOT NULL,
    `assignedByEmail` VARCHAR(191) NOT NULL,
    `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `endedAt` DATETIME(3) NULL,

    INDEX `gym_routine_assignments_memberId_endedAt_idx`(`memberId`, `endedAt`),
    INDEX `gym_routine_assignments_gymId_endedAt_idx`(`gymId`, `endedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_questions` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `text` VARCHAR(191) NOT NULL,
    `type` ENUM('TEXT', 'CHOICE', 'NUMBER') NOT NULL DEFAULT 'TEXT',
    `options` JSON NULL,
    `order` INTEGER NOT NULL DEFAULT 0,
    `archivedAt` DATETIME(3) NULL,

    INDEX `gym_questions_gymId_order_idx`(`gymId`, `order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_member_answers` (
    `id` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `questionId` VARCHAR(191) NOT NULL,
    `value` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `gym_member_answers_memberId_questionId_key`(`memberId`, `questionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_measurements` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `date` VARCHAR(10) NOT NULL,
    `weightKg` DECIMAL(5, 1) NULL,
    `bodyFatPct` DECIMAL(4, 1) NULL,
    `muscleMassKg` DECIMAL(5, 1) NULL,
    `bmi` DECIMAL(4, 1) NULL,
    `visceralFat` DECIMAL(4, 1) NULL,
    `notes` TEXT NULL,
    `createdByEmail` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deletedAt` DATETIME(3) NULL,

    INDEX `gym_measurements_memberId_date_idx`(`memberId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `gym_staff` ADD CONSTRAINT `gym_staff_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_members` ADD CONSTRAINT `gym_members_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_payments` ADD CONSTRAINT `gym_payments_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `gym_members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_exercises` ADD CONSTRAINT `gym_exercises_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_routines` ADD CONSTRAINT `gym_routines_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_routine_blocks` ADD CONSTRAINT `gym_routine_blocks_routineId_fkey` FOREIGN KEY (`routineId`) REFERENCES `gym_routines`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_block_exercises` ADD CONSTRAINT `gym_block_exercises_blockId_fkey` FOREIGN KEY (`blockId`) REFERENCES `gym_routine_blocks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_block_exercises` ADD CONSTRAINT `gym_block_exercises_exerciseId_fkey` FOREIGN KEY (`exerciseId`) REFERENCES `gym_exercises`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_routine_assignments` ADD CONSTRAINT `gym_routine_assignments_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `gym_members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_routine_assignments` ADD CONSTRAINT `gym_routine_assignments_routineId_fkey` FOREIGN KEY (`routineId`) REFERENCES `gym_routines`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_questions` ADD CONSTRAINT `gym_questions_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_member_answers` ADD CONSTRAINT `gym_member_answers_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `gym_members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_member_answers` ADD CONSTRAINT `gym_member_answers_questionId_fkey` FOREIGN KEY (`questionId`) REFERENCES `gym_questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `gym_measurements` ADD CONSTRAINT `gym_measurements_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `gym_members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

