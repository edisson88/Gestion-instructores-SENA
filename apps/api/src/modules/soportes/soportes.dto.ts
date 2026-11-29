import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { TipoSoporte } from '../../generated/prisma/enums';

export class CrearSoporteDto {
  @ApiProperty({ example: 'https://sena4-my.sharepoint.com/:x:/g/personal/ejemplo/abc123' })
  @IsString()
  @MaxLength(2048)
  url!: string;

  @ApiProperty({ enum: TipoSoporte })
  @IsEnum(TipoSoporte)
  tipoSoporte!: TipoSoporte;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;
}

export class RevisarSoporteDto {
  @ApiProperty({ enum: ['VERIFICADO', 'DEVUELTO'] })
  @IsIn(['VERIFICADO', 'DEVUELTO'], { message: 'El estado de revisión debe ser VERIFICADO o DEVUELTO.' })
  estado!: 'VERIFICADO' | 'DEVUELTO';

  @ApiPropertyOptional({ description: 'Obligatoria cuando se marca como DEVUELTO.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observacionRevision?: string;
}
