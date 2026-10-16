-- Mensualidad con monto (colones): precio por defecto del gym y monto de cada pago.
ALTER TABLE `gyms` ADD COLUMN `monthlyFee` INTEGER NULL;
ALTER TABLE `gym_payments` ADD COLUMN `amount` INTEGER NULL;
