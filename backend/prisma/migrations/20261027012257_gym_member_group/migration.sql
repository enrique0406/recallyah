-- AlterTable
ALTER TABLE `gym_members` ADD COLUMN `groupId` VARCHAR(36) NULL;

-- CreateIndex
CREATE INDEX `gym_members_gymId_groupId_idx` ON `gym_members`(`gymId`, `groupId`);
