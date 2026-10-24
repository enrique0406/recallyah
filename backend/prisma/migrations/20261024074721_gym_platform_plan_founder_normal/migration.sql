-- AlterTable: separa precio founder de precio normal (antes un solo precio por
-- plan y moneda). RENAME en vez de drop+add para no perder los precios founder
-- ya cargados.
ALTER TABLE `gym_platform_plans`
    RENAME COLUMN `priceCrc` TO `priceCrcFounder`,
    RENAME COLUMN `priceMxn` TO `priceMxnFounder`,
    ADD COLUMN `priceCrcNormal` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `priceMxnNormal` INTEGER NOT NULL DEFAULT 0;

-- AlterTable: founder/normal por negocio, lo decide Recallyah a mano. Default
-- true: todos los gimnasios existentes hoy ya pagan precio founder.
ALTER TABLE `gyms`
    ADD COLUMN `isFounder` BOOLEAN NOT NULL DEFAULT true;

-- Nombres nuevos de los planes + precios normales confirmados (24 oct 2026).
UPDATE `gym_platform_plans` SET `name` = 'Inicial',     `priceCrcNormal` = 19100, `priceMxnNormal` = 700  WHERE `code` = 'S';
UPDATE `gym_platform_plans` SET `name` = 'Crecimiento', `priceCrcNormal` = 37500, `priceMxnNormal` = 1375 WHERE `code` = 'M';
UPDATE `gym_platform_plans` SET `name` = 'Gran escala',  `priceCrcNormal` = 75000, `priceMxnNormal` = 2745 WHERE `code` = 'L';
