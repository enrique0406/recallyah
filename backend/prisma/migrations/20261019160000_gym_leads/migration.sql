-- CreateTable
CREATE TABLE `gym_leads` (
    `id` VARCHAR(191) NOT NULL,
    `country` VARCHAR(2) NOT NULL DEFAULT 'CR',
    `name` VARCHAR(191) NOT NULL,
    `city` VARCHAR(120) NULL,
    `contactName` VARCHAR(120) NULL,
    `phone` VARCHAR(40) NULL,
    `email` VARCHAR(160) NULL,
    `instagram` VARCHAR(120) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `contactedAt` VARCHAR(10) NULL,
    `nextStep` VARCHAR(300) NULL,
    `notes` VARCHAR(1000) NULL,
    `parentId` VARCHAR(191) NULL,
    `createdByEmail` VARCHAR(191) NOT NULL,
    `updatedByEmail` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `gym_leads_country_status_idx`(`country`, `status`),
    INDEX `gym_leads_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `gym_leads` ADD CONSTRAINT `gym_leads_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `gym_leads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
