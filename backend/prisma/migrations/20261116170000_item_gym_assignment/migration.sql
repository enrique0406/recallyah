-- AlterTable
ALTER TABLE `items` ADD COLUMN `gymAssignmentId` VARCHAR(36) NULL;

-- CreateIndex
CREATE INDEX `items_gymAssignmentId_idx` ON `items`(`gymAssignmentId`);
