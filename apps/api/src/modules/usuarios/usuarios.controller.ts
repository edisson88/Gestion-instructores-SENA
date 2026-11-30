import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type AuthUser } from '../../common/auth/auth.decorators';
import { ActualizarUsuarioDto, CrearUsuarioDto, ImportacionInstructoresDto, PasswordTemporalDto } from './usuarios.dto';
import { UsuariosService } from './usuarios.service';
import { ImportacionInstructoresService } from './importacion-instructores.service';

@ApiTags('Usuarios (administración / coordinación)')
@ApiBearerAuth()
@Roles('ADMIN', 'COORDINADOR')
@Controller('usuarios')
export class UsuariosController {
    constructor(
        private readonly usuarios: UsuariosService,
        private readonly importacion: ImportacionInstructoresService,
    ) { }

    @Get()
    @ApiQuery({ name: 'rol', required: false, enum: ['ADMIN', 'COORDINADOR', 'INSTRUCTOR'] })
    @ApiQuery({ name: 'q', required: false })
    @ApiOperation({ summary: 'Lista usuarios' })
    listar(@Query('rol') rol?: string, @Query('q') q?: string) {
        return this.usuarios.listar({ rol, q });
    }

    @Post()
    @ApiOperation({ summary: 'Crea una cuenta habilitada con contraseña temporal' })
    crear(@CurrentUser() user: AuthUser, @Body() dto: CrearUsuarioDto) {
        return this.usuarios.crear(user, dto);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Habilita/inhabilita o cambia el rol de OTRO usuario' })
    actualizar(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarUsuarioDto) {
        return this.usuarios.actualizar(user, id, dto);
    }

    @Post(':id/password-temporal')
    @ApiOperation({ summary: 'Asigna una contraseña temporal (habilita cuentas importadas sin contraseña)' })
    passwordTemporal(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PasswordTemporalDto) {
        return this.usuarios.asignarPasswordTemporal(user, id, dto.passwordTemporal);
    }

    @Post('importacion/previsualizar')
    @ApiOperation({ summary: 'Previsualiza una importación de instructores (JSON, sin escribir)' })
    previsualizar(@Body() dto: ImportacionInstructoresDto) {
        return this.importacion.previsualizar(dto.filas);
    }

    @Post('importacion/aplicar')
    @ApiOperation({ summary: 'Aplica la importación: crea solo filas nuevas, sin contraseña' })
    aplicar(@CurrentUser() user: AuthUser, @Body() dto: ImportacionInstructoresDto) {
        return this.importacion.aplicar(user, dto.filas);
    }
}
