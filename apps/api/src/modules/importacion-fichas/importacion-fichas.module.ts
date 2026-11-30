import { Module } from '@nestjs/common';
import { ImportacionFichasController } from './importacion-fichas.controller';
import { ImportacionFichasService } from './importacion-fichas.service';

@Module({
  controllers: [ImportacionFichasController],
  providers: [ImportacionFichasService],
  exports: [ImportacionFichasService],
})
export class ImportacionFichasModule {}
