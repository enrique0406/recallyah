-- Mini hábitos de rutina: 2 tablas nuevas. No toca ninguna tabla existente.

-- CreateTable
CREATE TABLE `routine_steps` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `itemId` VARCHAR(191) NOT NULL,
    `text` VARCHAR(200) NOT NULL,
    `order` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `routine_steps_itemId_order_idx`(`itemId`, `order`),
    INDEX `routine_steps_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `routine_step_completions` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `stepId` VARCHAR(191) NOT NULL,
    `day` VARCHAR(10) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `routine_step_completions_userId_day_idx`(`userId`, `day`),
    UNIQUE INDEX `routine_step_completions_stepId_day_key`(`stepId`, `day`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `routine_steps` ADD CONSTRAINT `routine_steps_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `routine_step_completions` ADD CONSTRAINT `routine_step_completions_stepId_fkey` FOREIGN KEY (`stepId`) REFERENCES `routine_steps`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

