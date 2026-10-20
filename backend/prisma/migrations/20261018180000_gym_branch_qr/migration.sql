-- AlterTable
ALTER TABLE `gym_branches` ADD COLUMN `qrToken` VARCHAR(64) NULL;

-- La sede principal conserva el QR que el gimnasio ya tiene impreso; las demás reciben uno propio.
UPDATE `gym_branches` b JOIN `gyms` g ON g.id = b.gymId SET b.qrToken = g.qrToken WHERE b.isMain = 1;
UPDATE `gym_branches` SET qrToken = CONCAT(REPLACE(UUID(), '-', ''), REPLACE(UUID(), '-', '')) WHERE qrToken IS NULL;

-- CreateIndex
CREATE UNIQUE INDEX `gym_branches_qrToken_key` ON `gym_branches`(`qrToken`);
