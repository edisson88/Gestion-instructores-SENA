import { Module } from '@nestjs/common';
import { SoportesController } from './soportes.controller';
import { SoportesService } from './soportes.service';

@Module({
  controllers: [SoportesController],
  providers: [SoportesService],
})
export class SoportesModule {}
