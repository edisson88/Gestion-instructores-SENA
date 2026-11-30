import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth/auth.decorators';
import {
  CrearCondicionamientoDto,
  CrearReporteCancelacionDto,
  GuardarInformeVoceroDto,
  RegistrarSoporteVoceroDto,
} from './informe-vocero.dto';
import { InformeVoceroService } from './informe-vocero.service';

@ApiTags('Informe del Vocero')
@ApiBearerAuth()
@Controller('fichas/:fichaId/periodos/:periodoId/informe-vocero')
export class InformeVoceroController {
  constructor(private readonly svc: InformeVoceroService) {}

  @Get()
  @ApiOperation({ summary: 'Consulta el Informe del Vocero de una ficha en un periodo' })
  obtener(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
  ) {
    return this.svc.obtener(user, fichaId, periodoId);
  }

  @Put()
  @ApiOperation({ summary: 'Guarda los datos generales, estado y análisis del Informe del Vocero' })
  guardar(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: GuardarInformeVoceroDto,
  ) {
    return this.svc.guardar(user, fichaId, periodoId, dto);
  }

  @Post('cancelaciones')
  @ApiOperation({ summary: 'Agrega o actualiza un aprendiz reportado para cancelación' })
  agregarCancelacion(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: CrearReporteCancelacionDto,
  ) {
    return this.svc.agregarCancelacion(user, fichaId, periodoId, dto);
  }

  @Delete('cancelaciones/:itemId')
  @ApiOperation({ summary: 'Elimina un aprendiz de la lista de reportados para cancelación' })
  eliminarCancelacion(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.svc.eliminarCancelacion(user, fichaId, periodoId, itemId);
  }

  @Post('condicionamientos')
  @ApiOperation({ summary: 'Agrega o actualiza un aprendiz con condicionamiento sin levantar' })
  agregarCondicionamiento(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: CrearCondicionamientoDto,
  ) {
    return this.svc.agregarCondicionamiento(user, fichaId, periodoId, dto);
  }

  @Delete('condicionamientos/:itemId')
  @ApiOperation({ summary: 'Elimina un condicionamiento sin levantar' })
  eliminarCondicionamiento(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.svc.eliminarCondicionamiento(user, fichaId, periodoId, itemId);
  }

  @Post('soportes')
  @ApiOperation({ summary: 'Registra o reemplaza un vínculo OneDrive HTTPS de soporte del vocero' })
  registrarSoporte(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: RegistrarSoporteVoceroDto,
  ) {
    return this.svc.registrarSoporte(user, fichaId, periodoId, dto);
  }
}
