import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth/auth.decorators';
import {
  CrearAprendizPendienteDto,
  GuardarAnalisisTransversalDto,
  GuardarInformeTransversalDto,
  RegistrarSoporteAnalisisTransversalDto,
  RegistrarSoporteTransversalDto,
} from './informe-transversal.dto';
import { InformeTransversalService } from './informe-transversal.service';

@ApiTags('Informe Transversal')
@ApiBearerAuth()
@Controller()
export class InformeTransversalController {
  constructor(private readonly svc: InformeTransversalService) {}

  @Get('fichas/:fichaId/periodos/:periodoId/informe-transversal')
  @ApiQuery({ name: 'instructorId', required: false, description: 'Usado por Coordinación/Admin para consultar un instructor específico' })
  @ApiOperation({ summary: 'Consulta el Informe Transversal/Complementario/Etapa Productiva de una ficha' })
  obtenerPorFicha(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Query('instructorId', new ParseUUIDPipe({ optional: true })) instructorId?: string,
  ) {
    return this.svc.obtenerPorFicha(user, fichaId, periodoId, instructorId);
  }

  @Put('fichas/:fichaId/periodos/:periodoId/informe-transversal')
  @ApiOperation({ summary: 'Guarda los datos generales y estado del Informe Transversal por ficha' })
  guardarPorFicha(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: GuardarInformeTransversalDto,
  ) {
    return this.svc.guardarPorFicha(user, fichaId, periodoId, dto);
  }

  @Delete('fichas/:fichaId/periodos/:periodoId/informe-transversal/:informeId')
  @ApiQuery({ name: 'instructorId', required: false, description: 'Opcional para conservar el contexto de consulta de Coordinación' })
  @ApiOperation({ summary: 'Elimina un registro de Informe Transversal (Coordinación/Admin o el propio instructor)' })
  eliminarPorFicha(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Param('informeId', ParseUUIDPipe) informeId: string,
    @Query('instructorId', new ParseUUIDPipe({ optional: true })) instructorId?: string,
  ) {
    return this.svc.eliminarPorFicha(user, fichaId, periodoId, informeId, instructorId);
  }

  @Post('fichas/:fichaId/periodos/:periodoId/informe-transversal/aprendices-pendientes')
  @ApiOperation({ summary: 'Agrega o actualiza un aprendiz pendiente de evidencia' })
  agregarAprendizPendiente(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: CrearAprendizPendienteDto,
  ) {
    return this.svc.agregarAprendizPendiente(user, fichaId, periodoId, dto);
  }

  @Delete('fichas/:fichaId/periodos/:periodoId/informe-transversal/aprendices-pendientes/:itemId')
  @ApiOperation({ summary: 'Elimina un aprendiz pendiente de evidencia' })
  eliminarAprendizPendiente(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.svc.eliminarAprendizPendiente(user, fichaId, periodoId, itemId);
  }

  @Post('fichas/:fichaId/periodos/:periodoId/informe-transversal/soportes')
  @ApiOperation({ summary: 'Registra o reemplaza un vínculo OneDrive HTTPS del informe transversal' })
  registrarSoporteFicha(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: RegistrarSoporteTransversalDto,
  ) {
    return this.svc.registrarSoporteFicha(user, fichaId, periodoId, dto);
  }

  // ---- Análisis general por periodo ----

  @Get('periodos/:periodoId/analisis-transversal')
  @ApiQuery({ name: 'instructorId', required: false })
  @ApiOperation({ summary: 'Consulta el Análisis general del instructor transversal por periodo' })
  obtenerAnalisisPeriodo(
    @CurrentUser() user: AuthUser,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Query('instructorId', new ParseUUIDPipe({ optional: true })) instructorId?: string,
  ) {
    return this.svc.obtenerAnalisisPeriodo(user, periodoId, instructorId);
  }

  @Put('periodos/:periodoId/analisis-transversal')
  @ApiOperation({ summary: 'Guarda el Análisis general del instructor transversal por periodo' })
  guardarAnalisisPeriodo(
    @CurrentUser() user: AuthUser,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: GuardarAnalisisTransversalDto,
  ) {
    return this.svc.guardarAnalisisPeriodo(user, periodoId, dto);
  }

  @Post('periodos/:periodoId/analisis-transversal/soportes')
  @ApiOperation({ summary: 'Registra o reemplaza el soporte OneDrive HTTPS del análisis general' })
  registrarSoporteAnalisisPeriodo(
    @CurrentUser() user: AuthUser,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: RegistrarSoporteAnalisisTransversalDto,
  ) {
    return this.svc.registrarSoporteAnalisisPeriodo(user, periodoId, dto);
  }
}
