import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsEnum, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { EstadoFicha, EstadoPeriodo } from '../../generated/prisma/enums';
import { ROLES_FICHA, type CodigoRolFicha } from '../../common/auth/roles.constants';

export class CrearPeriodoDto {
  @ApiProperty({ example: '2026-2' })
  @IsString()
  @Matches(/^[0-9A-Za-z\-_.]{3,20}$/, { message: 'Código inválido (3-20 caracteres, sin espacios).' })
  codigo!: string;

  @ApiProperty({ example: 'Segundo semestre 2026' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  nombre!: string;

  @ApiProperty({ example: '2026-07-01' })
  @IsDateString({ strict: true }, { message: 'Fecha de inicio inválida (AAAA-MM-DD).' })
  fechaInicio!: string;

  @ApiProperty({ example: '2026-12-15' })
  @IsDateString({ strict: true }, { message: 'Fecha de fin inválida (AAAA-MM-DD).' })
  fechaFin!: string;
}

export class ActualizarPeriodoDto {
  @ApiPropertyOptional({ enum: EstadoPeriodo })
  @IsOptional()
  @IsEnum(EstadoPeriodo)
  estado?: EstadoPeriodo;
}

export class CrearFichaDto {
  @ApiProperty({ example: '2900001' })
  @IsString()
  @Matches(/^[0-9]{4,12}$/, { message: 'El número de ficha debe tener solo dígitos (4-12).' })
  numero!: string;

  @ApiProperty({ example: 'Análisis y Desarrollo de Software' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  programaFormacion!: string;

  @ApiPropertyOptional({ example: 'Tecnólogo' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  nivelFormacion?: string;

  @ApiPropertyOptional({ example: 'Diurna' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  jornada?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  sede?: string;
}

export class ActualizarFichaDto {
  @ApiPropertyOptional({ enum: EstadoFicha })
  @IsOptional()
  @IsEnum(EstadoFicha)
  estado?: EstadoFicha;
}

export class CrearAsignacionDto {
  @ApiProperty()
  @IsUUID()
  usuarioId!: string;

  @ApiProperty()
  @IsUUID()
  fichaId!: string;

  @ApiProperty()
  @IsUUID()
  periodoId!: string;

  @ApiProperty({ enum: ROLES_FICHA })
  @IsIn(ROLES_FICHA)
  rol!: CodigoRolFicha;
}

export class ActualizarAsignacionDto {
  @ApiProperty()
  @IsBoolean()
  activa!: boolean;
}
