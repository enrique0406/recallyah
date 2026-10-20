-- AlterTable
ALTER TABLE `gyms`
  ADD COLUMN `phone` VARCHAR(191) NULL,
  ADD COLUMN `email` VARCHAR(191) NULL,
  ADD COLUMN `country` VARCHAR(2) NOT NULL DEFAULT 'CR',
  ADD COLUMN `currency` VARCHAR(3) NOT NULL DEFAULT 'CRC',
  ADD COLUMN `hours` VARCHAR(300) NULL,
  ADD COLUMN `logoUrl` VARCHAR(500) NULL,
  ADD COLUMN `ownerEmail` VARCHAR(191) NULL,
  ADD COLUMN `managerEmail` VARCHAR(191) NULL,
  ADD COLUMN `reminderDays` INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN `qrPrintedAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `gym_branches` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `address` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `hours` VARCHAR(300) NULL,
    `managerName` VARCHAR(191) NULL,
    `isMain` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `gym_branches_gymId_idx`(`gymId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_plans` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `branchId` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `duration` ENUM('DAY', 'MONTHLY', 'QUARTERLY', 'YEARLY') NOT NULL DEFAULT 'MONTHLY',
    `price` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `gym_plans_gymId_idx`(`gymId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `gym_staff` ADD COLUMN `branchId` VARCHAR(191) NULL;
ALTER TABLE `gym_invites` ADD COLUMN `branchId` VARCHAR(191) NULL;
ALTER TABLE `gym_members` ADD COLUMN `branchId` VARCHAR(191) NULL, ADD COLUMN `planId` VARCHAR(191) NULL;
ALTER TABLE `gym_payments` ADD COLUMN `method` VARCHAR(20) NULL;

-- AddForeignKey
ALTER TABLE `gym_branches` ADD CONSTRAINT `gym_branches_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `gym_plans` ADD CONSTRAINT `gym_plans_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `gym_plans` ADD CONSTRAINT `gym_plans_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `gym_branches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `gym_staff` ADD CONSTRAINT `gym_staff_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `gym_branches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `gym_members` ADD CONSTRAINT `gym_members_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `gym_branches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `gym_members` ADD CONSTRAINT `gym_members_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `gym_plans`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Todo gym existente arranca con su "Sede principal" y sus socios en ella.
INSERT INTO `gym_branches` (`id`, `gymId`, `name`, `isMain`, `active`) SELECT UUID(), `id`, 'Sede principal', true, true FROM `gyms`;
UPDATE `gym_members` m JOIN `gym_branches` b ON b.`gymId` = m.`gymId` AND b.`isMain` = true SET m.`branchId` = b.`id`;
