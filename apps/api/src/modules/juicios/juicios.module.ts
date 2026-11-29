import { Module } from '@nestjs/common';
import { JuiciosController } from './juicios.controller';
import { JuiciosService } from './juicios.service';

@Module({
  controllers: [JuiciosController],
  providers: [JuiciosService],
})
export class JuiciosModule {}
