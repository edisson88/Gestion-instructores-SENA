import { Body, Controller, Get, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type AuthUser } from '../../common/auth/auth.decorators';
import { ActualizarLineaBaseInstructorDto } from './instructor.dto';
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
