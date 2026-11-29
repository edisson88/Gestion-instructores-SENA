import { Module } from '@nestjs/common';
import { AcademicoModule } from '../academico/academico.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { SolicitudesController } from './solicitudes.controller';
import { SolicitudesService } from './solicitudes.service';

@Module({
  imports: [UsuariosModule, AcademicoModule],
  controllers: [SolicitudesController],
  providers: [SolicitudesService],
})
export class SolicitudesModule {}
