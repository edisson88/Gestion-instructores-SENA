import { Module } from '@nestjs/common';
import { AsignacionesController, FichasController, PeriodosController } from './academico.controller';
import { AcademicoService } from './academico.service';

@Module({
  controllers: [PeriodosController, FichasController, AsignacionesController],
  providers: [AcademicoService],
  exports: [AcademicoService],
})
export class AcademicoModule {}
