import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CorreccionProgramaNivelDto {
  @ApiProperty({ example: '3607661' })
  @IsString()
  @MinLength(4)
  @MaxLength(20)
  numero!: string;

  @ApiProperty({ example: 'EMPRENDIMIENTO Y FOMENTO EMPRESARIAL' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  programaFormacion!: string;

  @ApiPropertyOptional({ example: 'TECNICO' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  nivelFormacion?: string;
}

export class AsignacionManualImportDto {
  @ApiProperty({ example: '3235952' })
  @IsString()
  @MinLength(4)
  @MaxLength(20)
  numero!: string;

  @ApiProperty({ enum: ['VOCERO', 'ETAPA_PRODUCTIVA'] })
  @IsIn(['VOCERO', 'ETAPA_PRODUCTIVA'])
  rol!: 'VOCERO' | 'ETAPA_PRODUCTIVA';

  @ApiProperty()
  @IsUUID()
  usuarioId!: string;
}

export class ConfirmarImportacionFichasDto {
  @ApiPropertyOptional({
    description: 'Obligatorio si crearAsignaciones es true. No se crean asignaciones sin periodo.',
  })
  @IsOptional()
  @IsUUID()
  periodoId?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  crearAsignaciones?: boolean;

  @ApiPropertyOptional({
    type: [CorreccionProgramaNivelDto],
    description: 'Correcciones explícitas revisadas por coordinación (p. ej. fichas con programa y nivel invertidos).',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CorreccionProgramaNivelDto)
  correccionesProgramaNivel?: CorreccionProgramaNivelDto[];

  @ApiPropertyOptional({
    type: [AsignacionManualImportDto],
    description: 'Selecciones manuales de instructor para propuestas sin coincidencia exacta.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => AsignacionManualImportDto)
  asignacionesManuales?: AsignacionManualImportDto[];
}

export class RevisarLineaBaseDto {
  @ApiProperty({ enum: ['PENDIENTE_REVISION', 'REVISADO', 'DESCARTADO'] })
  @IsIn(['PENDIENTE_REVISION', 'REVISADO', 'DESCARTADO'])
  estadoRevision!: 'PENDIENTE_REVISION' | 'REVISADO' | 'DESCARTADO';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observacionRevision?: string;

  @ApiPropertyOptional({ description: 'Si true, actualiza programaFormacion y nivelFormacion de la ficha.' })
  @IsOptional()
  @IsBoolean()
  actualizarFicha?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  programaFormacion?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  nivelFormacion?: string;
}
