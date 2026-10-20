-- AlterTable
ALTER TABLE `gym_branches` ADD COLUMN `plan` VARCHAR(1) NOT NULL DEFAULT 'S';

-- Cada sede arranca con el plan que le corresponde por sus clientes actuales.
UPDATE `gym_branches` b
SET b.plan = CASE
  WHEN (SELECT COUNT(*) FROM `gym_members` m WHERE m.branchId = b.id AND m.deletedAt IS NULL) > 120 THEN 'L'
  WHEN (SELECT COUNT(*) FROM `gym_members` m WHERE m.branchId = b.id AND m.deletedAt IS NULL) > 25 THEN 'M'
  ELSE 'S' END;
