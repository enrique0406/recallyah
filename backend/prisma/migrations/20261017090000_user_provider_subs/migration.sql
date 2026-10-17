-- AlterTable
ALTER TABLE `users` ADD COLUMN `appleSub` VARCHAR(255) NULL,
    ADD COLUMN `googleSub` VARCHAR(255) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `users_googleSub_key` ON `users`(`googleSub`);

-- CreateIndex
CREATE UNIQUE INDEX `users_appleSub_key` ON `users`(`appleSub`);

