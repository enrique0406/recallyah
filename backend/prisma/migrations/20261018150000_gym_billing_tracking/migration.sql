-- AlterTable
ALTER TABLE `gyms`
  ADD COLUMN `paidUntil` DATETIME(3) NULL,
  ADD COLUMN `adminNotes` VARCHAR(1000) NULL;
