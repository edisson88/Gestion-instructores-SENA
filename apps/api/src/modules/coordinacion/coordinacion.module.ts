import { Module } from '@nestjs/common';
import { CoordinacionController } from './coordinacion.controller';
import { CoordinacionService } from './coordinacion.service';

@Module({
  controllers: [CoordinacionController],
  providers: [CoordinacionService],
})
export class CoordinacionModule {}
