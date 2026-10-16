-- CreateTable
CREATE TABLE `desafio_duos` (
    `id` VARCHAR(191) NOT NULL,
    `fromUserId` VARCHAR(191) NOT NULL,
    `toUserId` VARCHAR(191) NOT NULL,
    `semana` VARCHAR(10) NOT NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `desafio_duos_fromUserId_semana_idx`(`fromUserId`, `semana`),
    INDEX `desafio_duos_toUserId_semana_idx`(`toUserId`, `semana`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

