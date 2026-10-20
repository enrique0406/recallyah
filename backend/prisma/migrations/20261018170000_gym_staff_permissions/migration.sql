-- AlterTable
ALTER TABLE `gym_staff` ADD COLUMN `permissions` JSON NULL;

-- AlterTable
ALTER TABLE `gym_invites` ADD COLUMN `permissions` JSON NULL;
