-- AlterTable
ALTER TABLE `gym_branches` MODIFY `plan` VARCHAR(16) NOT NULL DEFAULT 'S';

-- CreateTable
CREATE TABLE `gym_platform_plans` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(16) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `maxMembers` INTEGER NULL,
    `priceCrc` INTEGER NOT NULL DEFAULT 0,
    `priceMxn` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sort` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `gym_platform_plans_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `gym_platform_payments` (
    `id` VARCHAR(191) NOT NULL,
    `gymId` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `months` INTEGER NOT NULL DEFAULT 1,
    `note` VARCHAR(300) NULL,
    `prevPaidUntil` DATETIME(3) NULL,
    `newPaidUntil` DATETIME(3) NOT NULL,
    `createdByEmail` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `gym_platform_payments_gymId_createdAt_idx`(`gymId`, `createdAt`),
    INDEX `gym_platform_payments_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `gym_platform_payments` ADD CONSTRAINT `gym_platform_payments_gymId_fkey` FOREIGN KEY (`gymId`) REFERENCES `gyms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Planes iniciales (precios en 0: se fijan desde el backoffice)
INSERT INTO `gym_platform_plans` (`id`, `code`, `name`, `maxMembers`, `sort`) VALUES
  (UUID(), 'S', 'Plan S', 25, 1),
  (UUID(), 'M', 'Plan M', 120, 2),
  (UUID(), 'L', 'Plan L', NULL, 3);
