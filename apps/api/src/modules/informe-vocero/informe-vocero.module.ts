import { Module } from '@nestjs/common';
import { InformeVoceroController } from './informe-vocero.controller';
import { InformeVoceroService } from './informe-vocero.service';

@Module({
  controllers: [InformeVoceroController],
  providers: [InformeVoceroService],
  exports: [InformeVoceroService],
})
export class InformeVoceroModule {}
