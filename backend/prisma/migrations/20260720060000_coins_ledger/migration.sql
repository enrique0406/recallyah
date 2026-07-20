-- CreateTable: saldo por usuario y moneda.
-- Espejo rápido del libro mayor: la verdad auditable es SUM(coin_ledger.delta).
-- Los dos se escriben en la misma transacción, nunca por separado.
CREATE TABLE `coin_balances` (
    `userId` VARCHAR(191) NOT NULL,
    `currency` ENUM('geckcoin', 'gcoin') NOT NULL,
    `amount` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`userId`, `currency`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: libro mayor APPEND-ONLY. Una fila por movimiento; nunca se
-- actualiza ni se borra.
--
-- `idempotencyKey` + el unique de abajo son la pieza central de todo el diseño: es
-- lo que hace que reclamar dos veces el mismo día, o que un recibo de tienda llegue
-- repetido, no acredite dos veces. Al chocar contra el unique revienta la
-- transacción entera y el saldo queda intacto. Sin locks.
--
-- El enum se declara inline en cada columna: MySQL no tiene tipos enum nombrados
-- (a diferencia de Postgres), y así es como Prisma lo genera.
CREATE TABLE `coin_ledger` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `currency` ENUM('geckcoin', 'gcoin') NOT NULL,
    `delta` INTEGER NOT NULL,
    `reason` VARCHAR(32) NOT NULL,
    `idempotencyKey` VARCHAR(191) NOT NULL,
    `meta` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `coin_ledger_userId_idempotencyKey_key`(`userId`, `idempotencyKey`),
    INDEX `coin_ledger_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `coin_balances` ADD CONSTRAINT `coin_balances_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `coin_ledger` ADD CONSTRAINT `coin_ledger_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Sin backfill: los saldos arrancan en cero y las filas se crean al primer
-- movimiento. Nadie tenía monedas antes de esta migración.
