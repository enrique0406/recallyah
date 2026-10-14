-- Ligas: catálogo de divisiones, temporadas, grupos (global/privado),
-- participantes (reales o bots) e historial de ascenso/descenso.
-- El tope de 15, la mezcla de bots y las reglas Bronce/Maestro las aplica
-- el código, no este schema.

-- CreateTable
CREATE TABLE `leagues` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `tier` INTEGER NOT NULL,
    `allowsPromotion` BOOLEAN NOT NULL,
    `allowsDemotion` BOOLEAN NOT NULL,

    UNIQUE INDEX `leagues_tier_key`(`tier`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `league_seasons` (
    `id` VARCHAR(191) NOT NULL,
    `leagueId` VARCHAR(191) NOT NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NOT NULL,
    `status` ENUM('active', 'closed') NOT NULL DEFAULT 'active',

    INDEX `league_seasons_leagueId_idx`(`leagueId`),
    INDEX `league_seasons_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `league_groups` (
    `id` VARCHAR(191) NOT NULL,
    `leagueSeasonId` VARCHAR(191) NULL,
    `type` ENUM('global', 'private') NOT NULL,
    `inviteCode` VARCHAR(191) NULL,
    `createdByUserId` VARCHAR(191) NULL,

    UNIQUE INDEX `league_groups_inviteCode_key`(`inviteCode`),
    INDEX `league_groups_leagueSeasonId_idx`(`leagueSeasonId`),
    INDEX `league_groups_createdByUserId_idx`(`createdByUserId`),
    INDEX `league_groups_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `league_participants` (
    `id` VARCHAR(191) NOT NULL,
    `leagueGroupId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `isBot` BOOLEAN NOT NULL DEFAULT false,
    `recoveredSeconds` INTEGER NOT NULL DEFAULT 0,
    `lastSyncAt` DATETIME(3) NOT NULL,
    `result` ENUM('promoted', 'demoted', 'stayed') NULL,

    UNIQUE INDEX `league_participants_leagueGroupId_userId_key`(`leagueGroupId`, `userId`),
    INDEX `league_participants_leagueGroupId_idx`(`leagueGroupId`),
    INDEX `league_participants_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `league_transitions` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `leagueSeasonId` VARCHAR(191) NOT NULL,
    `leagueId` VARCHAR(191) NOT NULL,
    `result` ENUM('promoted', 'demoted', 'stayed') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `league_transitions_userId_idx`(`userId`),
    INDEX `league_transitions_leagueSeasonId_idx`(`leagueSeasonId`),
    INDEX `league_transitions_leagueId_idx`(`leagueId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `league_seasons` ADD CONSTRAINT `league_seasons_leagueId_fkey` FOREIGN KEY (`leagueId`) REFERENCES `leagues`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `league_groups` ADD CONSTRAINT `league_groups_leagueSeasonId_fkey` FOREIGN KEY (`leagueSeasonId`) REFERENCES `league_seasons`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `league_groups` ADD CONSTRAINT `league_groups_createdByUserId_fkey` FOREIGN KEY (`createdByUserId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `league_participants` ADD CONSTRAINT `league_participants_leagueGroupId_fkey` FOREIGN KEY (`leagueGroupId`) REFERENCES `league_groups`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `league_participants` ADD CONSTRAINT `league_participants_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `league_transitions` ADD CONSTRAINT `league_transitions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `league_transitions` ADD CONSTRAINT `league_transitions_leagueSeasonId_fkey` FOREIGN KEY (`leagueSeasonId`) REFERENCES `league_seasons`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `league_transitions` ADD CONSTRAINT `league_transitions_leagueId_fkey` FOREIGN KEY (`leagueId`) REFERENCES `leagues`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
