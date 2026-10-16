import { Module } from '@nestjs/common';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';

// Inventario, consumibles de la tienda y pociones activas (spec Partes 10–11).
// Exporta el servicio para que el completado aplique el XP de la poción.
@Module({
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
