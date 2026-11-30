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
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EstadoUsuario, TipoDocumento } from '../../generated/prisma/enums';
import { ROLES_SISTEMA, type CodigoRolSistema } from '../../common/auth/roles.constants';

export class PerfilInstructorDto {
  @ApiProperty({ enum: TipoDocumento })
  @IsEnum(TipoDocumento)
  tipoDocumento!: TipoDocumento;

  @ApiProperty({ example: '1000000001' })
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
}

export class CrearUsuarioDto {
  @ApiProperty()
  @IsEmail({}, { message: 'Correo inválido.' })
  @MaxLength(254)
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  nombreCompleto!: string;

  @ApiProperty({ enum: ROLES_SISTEMA, default: 'INSTRUCTOR' })
  @IsIn(ROLES_SISTEMA)
  rolSistema!: CodigoRolSistema;

  @ApiProperty({ format: 'password', description: 'Contraseña temporal; el usuario deberá cambiarla al ingresar.' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  passwordTemporal!: string;

  @ApiPropertyOptional({ type: PerfilInstructorDto, description: 'Obligatorio para instructores.' })
  @IsOptional()
  @ValidateNested()
  @Type(() => PerfilInstructorDto)
  perfil?: PerfilInstructorDto;
}

export class ActualizarUsuarioDto {
  @ApiPropertyOptional({ enum: EstadoUsuario })
  @IsOptional()
  @IsEnum(EstadoUsuario)
  estado?: EstadoUsuario;

  @ApiPropertyOptional({ enum: ROLES_SISTEMA })
  @IsOptional()
  @IsIn(ROLES_SISTEMA)
  rolSistema?: CodigoRolSistema;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  nombreCompleto?: string;
}

export class PasswordTemporalDto {
  @ApiProperty({ format: 'password' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  passwordTemporal!: string;
}

// ---- Importación supervisada (JSON; el lector de Excel llegará en otra etapa) ----

export class FilaImportacionInstructorDto {
  @ApiProperty()
  @IsString()
  @MaxLength(150)
  nombreCompleto!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ enum: TipoDocumento })
  @IsEnum(TipoDocumento)
  tipoDocumento!: TipoDocumento;

  @ApiProperty()
  @IsString()
  @MaxLength(30)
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
}

export class ImportacionInstructoresDto {
  @ApiProperty({ type: [FilaImportacionInstructorDto] })
  @IsArray()
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => FilaImportacionInstructorDto)
  filas!: FilaImportacionInstructorDto[];
}
