-- AlterTable
ALTER TABLE `gym_branches`
  ADD COLUMN `email` VARCHAR(191) NULL,
  ADD COLUMN `whatsapp` VARCHAR(40) NULL,
  ADD COLUMN `reference` VARCHAR(300) NULL,
  ADD COLUMN `services` JSON NULL,
  ADD COLUMN `schedule` JSON NULL;
