-- CreateTable
CREATE TABLE `user_items` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `sku` VARCHAR(64) NOT NULL,
    `paidAmount` INTEGER NOT NULL,
    `paidIn` ENUM('geckcoin', 'gcoin') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_items_userId_idx`(`userId`),
    UNIQUE INDEX `user_items_userId_sku_key`(`userId`, `sku`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_items` ADD CONSTRAINT `user_items_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
