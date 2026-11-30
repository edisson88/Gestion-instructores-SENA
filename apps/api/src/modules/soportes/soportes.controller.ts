import { Body, Controller, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type AuthUser } from '../../common/auth/auth.decorators';
import { CrearSoporteDto, RevisarSoporteDto } from './soportes.dto';
import { SoportesService } from './soportes.service';

@ApiTags('Vínculos de soporte (OneDrive)')
@ApiBearerAuth()
@Controller()
export class SoportesController {
  constructor(private readonly svc: SoportesService) {}

  @Post('fichas/:fichaId/periodos/:periodoId/soportes')
  @ApiOperation({ summary: 'Registra una URL HTTPS de soporte en OneDrive para una ficha' })
  registrar(
    @CurrentUser() user: AuthUser,
    @Param('fichaId', ParseUUIDPipe) fichaId: string,
    @Param('periodoId', ParseUUIDPipe) periodoId: string,
    @Body() dto: CrearSoporteDto,
  ) {
    return this.svc.registrarEnFicha(user, fichaId, periodoId, dto);
  }

  @Roles('ADMIN', 'COORDINADOR')
  @Patch('soportes/:id/revisar')
  @ApiOperation({ summary: 'Marca un soporte como VERIFICADO o DEVUELTO con observación (coordinación)' })
  revisar(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevisarSoporteDto,
  ) {
    return this.svc.revisar(user, id, dto);
  }
}
