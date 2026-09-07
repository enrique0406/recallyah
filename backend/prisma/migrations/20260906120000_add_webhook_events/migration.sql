-- CreateTable: webhooks entrantes (hoy solo RevenueCat).
--
-- DEDUPE: la PK es `event.id`. RevenueCat reintenta el mismo `event.id` hasta 5
-- veces / varias horas si no recibe un 2xx; el segundo INSERT choca (P2002) y el
-- handler sale sin re-ejecutar la lógica → no hay doble Pro ni doble acreditación
-- de gcoin. Si la lógica de negocio falla DESPUÉS de insertar, la fila se borra
-- para que el reintento la vuelva a procesar limpia.
--
-- AUDITORÍA: los demás campos guardan el evento crudo (tal como lo mandó
-- RevenueCat) para poder investigar una compra/refund más tarde. `userId` se
-- rellena tras resolverlo (NULL si el evento no matcheó ninguna cuenta). No es
-- fuente de verdad: el estado vive en `subscriptions` / `coin_ledger`.
--
-- Sin FK a `users`: un evento puede no resolver a ningún usuario y la fila tiene
-- que quedar igual.
CREATE TABLE `webhook_events` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(16) NOT NULL,
    `type` VARCHAR(48) NOT NULL,
    `appUserId` VARCHAR(191) NULL,
    `userId` VARCHAR(191) NULL,
    `store` VARCHAR(24) NULL,
    `environment` VARCHAR(16) NULL,
    `productId` VARCHAR(191) NULL,
    `transactionId` VARCHAR(191) NULL,
    `originalTransactionId` VARCHAR(191) NULL,
    `entitlementIds` JSON NULL,
    `priceUsd` DOUBLE NULL,
    `currency` VARCHAR(8) NULL,
    `cancelReason` VARCHAR(32) NULL,
    `eventAt` DATETIME(3) NULL,
    `expiresAt` DATETIME(3) NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `webhook_events_receivedAt_idx`(`receivedAt`),
    INDEX `webhook_events_userId_idx`(`userId`),
    INDEX `webhook_events_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
