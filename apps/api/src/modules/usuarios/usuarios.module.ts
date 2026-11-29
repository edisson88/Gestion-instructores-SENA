import { Module } from '@nestjs/common';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';
import { ImportacionInstructoresService } from './importacion-instructores.service';

@Module({
  controllers: [UsuariosController],
  providers: [UsuariosService, ImportacionInstructoresService],
  exports: [UsuariosService],
})
export class UsuariosModule {}
