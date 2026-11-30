import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public, Roles, type AuthUser } from '../../common/auth/auth.decorators';
import { AprobarSolicitudDto, CrearSolicitudRegistroDto, RechazarSolicitudDto } from './solicitudes.dto';
import { SolicitudesService } from './solicitudes.service';

@ApiTags('Solicitudes de registro')
@Controller('solicitudes-registro')
export class SolicitudesController {
  constructor(private readonly svc: SolicitudesService) { }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  @ApiOperation({ summary: 'Envía una solicitud de acceso (queda PENDIENTE, no otorga acceso)' })
  crear(@Body() dto: CrearSolicitudRegistroDto) {
    return this.svc.crearPublica(dto);
  }

  @ApiBearerAuth()
  @Roles('ADMIN', 'COORDINADOR')
  @Get()
  @ApiQuery({ name: 'estado', required: false, enum: ['PENDIENTE', 'APROBADA', 'RECHAZADA'] })
  @ApiOperation({ summary: 'Lista solicitudes de registro (coordinación)' })
  listar(@Query('estado') estado?: string) {
    return this.svc.listar(estado);
  }

  @ApiBearerAuth()
  @Roles('ADMIN', 'COORDINADOR')
  @Post(':id/aprobar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Aprueba una solicitud, crea la cuenta y asigna fichas opcionales' })
  aprobar(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AprobarSolicitudDto) {
    return this.svc.aprobar(user, id, dto);
  }

  @ApiBearerAuth()
  @Roles('ADMIN', 'COORDINADOR')
  @Post(':id/rechazar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rechaza una solicitud con observación' })
  rechazar(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RechazarSolicitudDto) {
    return this.svc.rechazar(user, id, dto);
  }
}
