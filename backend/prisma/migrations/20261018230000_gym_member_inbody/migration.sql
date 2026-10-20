-- AlterTable
ALTER TABLE `gym_members` ADD COLUMN `inbody` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `inbodyEveryWeeks` INTEGER NULL,
    ADD COLUMN `goal` VARCHAR(120) NULL,
    ADD COLUMN `heightCm` INTEGER NULL;
