-- AlterTable
ALTER TABLE `user_items` ADD COLUMN `source` ENUM('purchase', 'manual') NOT NULL DEFAULT 'purchase';
