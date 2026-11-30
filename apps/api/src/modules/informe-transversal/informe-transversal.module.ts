import { Module } from '@nestjs/common';
import { InformeTransversalController } from './informe-transversal.controller';
import { InformeTransversalService } from './informe-transversal.service';

@Module({
  controllers: [InformeTransversalController],
  providers: [InformeTransversalService],
  exports: [InformeTransversalService],
})
export class InformeTransversalModule {}
