import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { TipoDocumento } from '../../generated/prisma/enums';
import { ROLES_FICHA, type CodigoRolFicha } from '../../common/auth/roles.constants';

export class CrearSolicitudRegistroDto {
  @ApiProperty({ example: 'Laura Gómez Pérez' })
  @IsString()
  @MinLength(3, { message: 'Ingrese su nombre completo.' })
  @MaxLength(150)
  nombreCompleto!: string;

  @ApiProperty({ example: 'laura.gomez@example.com' })
  @IsEmail({}, { message: 'Correo inválido.' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ enum: TipoDocumento })
  @IsEnum(TipoDocumento)
  tipoDocumento!: TipoDocumento;

  @ApiProperty({ example: '1012345678' })
  @IsString()
  @Matches(/^[0-9A-Za-z.\-\s]{4,20}$/, { message: 'Número de documento inválido.' })
  numeroDocumento!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  areaFormacion?: string;

  @ApiPropertyOptional({ description: 'Números de ficha declarados (informativo, no otorga acceso).' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  fichasDeclaradas?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  mensaje?: string;
}

export class AsignacionInicialDto {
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

export class AprobarSolicitudDto {
  @ApiProperty({ format: 'password', description: 'Contraseña temporal que se entregará al instructor.' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  passwordTemporal!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  observacionRevision?: string;

  @ApiPropertyOptional({ type: [AsignacionInicialDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AsignacionInicialDto)
  asignaciones?: AsignacionInicialDto[];
}

export class RechazarSolicitudDto {
  @ApiProperty({ description: 'Motivo del rechazo.' })
  @IsString()
  @MinLength(5, { message: 'Indique una observación de al menos 5 caracteres.' })
  @MaxLength(500)
  observacionRevision!: string;
}
