import { Module } from '@nestjs/common';
import {
  AsignacionesController,
  FichasController,
  PeriodosController,
  RolesController,
} from './academico.controller';
import { AcademicoService } from './academico.service';

@Module({
  controllers: [RolesController, PeriodosController, FichasController, AsignacionesController],
  providers: [AcademicoService],
  exports: [AcademicoService],
})
export class AcademicoModule { }
