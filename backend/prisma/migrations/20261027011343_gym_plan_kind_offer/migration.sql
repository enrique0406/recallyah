-- AlterTable
ALTER TABLE `gym_plans` ADD COLUMN `kind` VARCHAR(16) NOT NULL DEFAULT 'individual',
    ADD COLUMN `offerPrice` INTEGER NULL,
    ADD COLUMN `offerUntil` DATETIME(3) NULL;
