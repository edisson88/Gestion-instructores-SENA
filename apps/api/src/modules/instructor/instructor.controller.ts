import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type AuthUser } from '../../common/auth/auth.decorators';
import {
  ActualizarLineaBaseInstructorDto,
  RegistrarFichaInstructorDto,
  VincularFichaInstructorDto,
} from './instructor.dto';
import { InstructorService } from './instructor.service';

@ApiTags('Instructor')
@ApiBearerAuth()
@Roles('INSTRUCTOR')
@Controller('instructor')
export class InstructorController {
  constructor(private readonly svc: InstructorService) {}

  @Get('mis-fichas')
  @ApiQuery({ name: 'periodoId', required: false })
  @ApiOperation({ summary: 'Lista las fichas asignadas al instructor en el periodo seleccionado' })
  misFichas(
    @CurrentUser() user: AuthUser,
    @Query('periodoId', new ParseUUIDPipe({ optional: true })) periodoId?: string,
  ) {
    return this.svc.misFichas(user, periodoId);
  }

  @Get('fichas-disponibles')
  @ApiOperation({ summary: 'Lista las fichas activas con sus estadísticas para vincular desde el panel del instructor' })
  listarFichasDisponibles() {
    return this.svc.listarFichasDisponibles();
  }

  @Post('fichas/vincular')
  @ApiOperation({ summary: 'Vincula una ficha existente al instructor autenticado con el rol seleccionado' })
  vincularFicha(@CurrentUser() user: AuthUser, @Body() dto: VincularFichaInstructorDto) {
    return this.svc.vincularFichaExistente(user, dto);
  }

  @Post('fichas')
  @ApiOperation({
    summary: 'Registra manualmente una ficha y la asigna al instructor autenticado',
    description:
      'Si el número de ficha ya existe no se duplica: se vincula al instructor con el rol elegido. ' +
      'La asignación queda activa de inmediato y es visible para Coordinación.',
  })
  registrarFicha(@CurrentUser() user: AuthUser, @Body() dto: RegistrarFichaInstructorDto) {
    return this.svc.registrarFicha(user, dto);
  }

  @Put('fichas/:fichaId/periodos/:periodoId/linea-base')
  @ApiOperation({ summary: 'Actualiza las estadísticas de la ficha desde el módulo de instructor' })
  actualizarLineaBase(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: ActualizarLineaBaseInstructorDto,
  ) {
    return this.svc.actualizarLineaBase(user, fichaId, periodoId, dto);
  }
}
