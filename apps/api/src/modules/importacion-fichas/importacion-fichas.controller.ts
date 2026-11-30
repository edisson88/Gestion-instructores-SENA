import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type AuthUser } from '../../common/auth/auth.decorators';
import { ConfirmarImportacionFichasDto, RevisarLineaBaseDto } from './importacion-fichas.dto';
import { ImportacionFichasService } from './importacion-fichas.service';

@ApiTags('Importación inicial de fichas (línea base)')
@ApiBearerAuth()
@Roles('ADMIN', 'COORDINADOR')
@Controller('importacion-fichas')
export class ImportacionFichasController {
  constructor(private readonly svc: ImportacionFichasService) {}

  @Get('previsualizar')
  @ApiOperation({ summary: 'Previsualiza las 54 fichas de data/fichas_base_para_importar.json con alertas y coincidencias exactas' })
  previsualizar() {
    return this.svc.previsualizar();
  }

  @Post('confirmar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirma importación transaccional e idempotente de fichas, línea base y asignaciones opcionales' })
  confirmar(@CurrentUser() user: AuthUser, @Body() dto: ConfirmarImportacionFichasDto) {
    return this.svc.confirmar(user, dto);
  }

  @Patch('linea-base/:id/revisar')
  @ApiOperation({ summary: 'Actualiza el estado de revisión de una línea base (y opcionalmente corrige programa/nivel)' })
  revisar(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevisarLineaBaseDto,
  ) {
    return this.svc.revisarLineaBase(user, id, dto);
  }
}
