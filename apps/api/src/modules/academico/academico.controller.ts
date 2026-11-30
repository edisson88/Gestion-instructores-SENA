import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type AuthUser } from '../../common/auth/auth.decorators';
import {
  ActualizarAsignacionDto,
  ActualizarFichaDto,
  ActualizarPeriodoDto,
  CrearAsignacionDto,
  CrearFichaDto,
  CrearPeriodoDto,
} from './academico.dto';
import { AcademicoService } from './academico.service';

@ApiTags('Catálogo de roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly svc: AcademicoService) { }

  @Get()
  @ApiQuery({ name: 'ambito', required: false, enum: ['SISTEMA', 'FICHA'] })
  @ApiOperation({ summary: 'Lista los roles activos del catálogo (SISTEMA y FICHA)' })
  listar(@Query('ambito') ambito?: string) {
    return this.svc.listarRoles(ambito);
  }
}

@ApiTags('Periodos de reporte')
@ApiBearerAuth()
@Controller('periodos')
export class PeriodosController {
  constructor(private readonly svc: AcademicoService) { }

  @Get()
  @ApiOperation({ summary: 'Lista periodos de reporte (cualquier usuario autenticado)' })
  listar() {
    return this.svc.listarPeriodos();
  }

  @Roles('ADMIN', 'COORDINADOR')
  @Post()
  @ApiOperation({ summary: 'Crea un periodo de reporte' })
  crear(@Body() dto: CrearPeriodoDto) {
    return this.svc.crearPeriodo(dto);
  }

  @Roles('ADMIN', 'COORDINADOR')
  @Patch(':id')
  @ApiOperation({ summary: 'Abre o cierra un periodo' })
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarPeriodoDto) {
    return this.svc.actualizarPeriodo(id, dto);
  }
}

@ApiTags('Fichas (administración / coordinación)')
@ApiBearerAuth()
@Roles('ADMIN', 'COORDINADOR')
@Controller('fichas')
export class FichasController {
  constructor(private readonly svc: AcademicoService) { }

  @Get()
  @ApiQuery({ name: 'q', required: false })
  @ApiOperation({ summary: 'Lista todas las fichas' })
  listar(@Query('q') q?: string) {
    return this.svc.listarFichas(q);
  }

  @Post()
  @ApiOperation({ summary: 'Crea una ficha' })
  crear(@Body() dto: CrearFichaDto) {
    return this.svc.crearFicha(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Activa o inactiva una ficha' })
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarFichaDto) {
    return this.svc.actualizarFicha(id, dto);
  }
}

@ApiTags('Asignaciones (administración / coordinación)')
@ApiBearerAuth()
@Roles('ADMIN', 'COORDINADOR')
@Controller('asignaciones')
export class AsignacionesController {
  constructor(private readonly svc: AcademicoService) { }

  @Get()
  @ApiQuery({ name: 'periodoId', required: false })
  @ApiQuery({ name: 'fichaId', required: false })
  @ApiQuery({ name: 'usuarioId', required: false })
  @ApiOperation({ summary: 'Lista asignaciones instructor-ficha-rol' })
  listar(
    @Query('periodoId', new ParseUUIDPipe({ optional: true })) periodoId?: string,
    @Query('fichaId', new ParseUUIDPipe({ optional: true })) fichaId?: string,
    @Query('usuarioId', new ParseUUIDPipe({ optional: true })) usuarioId?: string,
  ) {
    return this.svc.listarAsignaciones({ periodoId, fichaId, usuarioId });
  }

  @Post()
  @ApiOperation({ summary: 'Asigna un instructor a una ficha (VOCERO, TRANSVERSAL, COMPLEMENTARIO, ETAPA_PRODUCTIVA)' })
  crear(@CurrentUser() user: AuthUser, @Body() dto: CrearAsignacionDto) {
    return this.svc.crearAsignacion(user, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Activa o desactiva una asignación' })
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarAsignacionDto) {
    return this.svc.actualizarAsignacion(id, dto.activa);
  }
}
