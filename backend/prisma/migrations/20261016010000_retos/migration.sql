-- CreateTable
CREATE TABLE `retos` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `type` VARCHAR(16) NOT NULL,
    `meta` INTEGER NULL,
    `currency` VARCHAR(8) NOT NULL,
    `bet` INTEGER NOT NULL,
    `maxPlayers` INTEGER NOT NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'open',
    `inviteCode` VARCHAR(12) NOT NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `winners` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,

    UNIQUE INDEX `retos_inviteCode_key`(`inviteCode`),
    INDEX `retos_status_startsAt_idx`(`status`, `startsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reto_players` (
    `id` VARCHAR(191) NOT NULL,
    `retoId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `joinedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `leftAt` DATETIME(3) NULL,
    `score` INTEGER NOT NULL DEFAULT 0,
    `out` BOOLEAN NOT NULL DEFAULT false,

    INDEX `reto_players_userId_idx`(`userId`),
    UNIQUE INDEX `reto_players_retoId_userId_key`(`retoId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reto_invites` (
    `id` VARCHAR(191) NOT NULL,
    `retoId` VARCHAR(191) NOT NULL,
    `fromUserId` VARCHAR(191) NOT NULL,
    `toUserId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `reto_invites_toUserId_status_idx`(`toUserId`, `status`),
    UNIQUE INDEX `reto_invites_retoId_toUserId_key`(`retoId`, `toUserId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `reto_players` ADD CONSTRAINT `reto_players_retoId_fkey` FOREIGN KEY (`retoId`) REFERENCES `retos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reto_players` ADD CONSTRAINT `reto_players_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reto_invites` ADD CONSTRAINT `reto_invites_retoId_fkey` FOREIGN KEY (`retoId`) REFERENCES `retos`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

