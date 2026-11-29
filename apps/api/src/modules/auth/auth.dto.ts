import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'instructor@example.com' })
  @IsEmail({}, { message: 'Correo inválido.' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ format: 'password' })
  @IsString()
  @MinLength(1, { message: 'La contraseña es obligatoria.' })
  @MaxLength(128)
  password!: string;
}

export class CambiarPasswordDto {
  @ApiProperty({ format: 'password' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  passwordActual!: string;

  @ApiProperty({ format: 'password', description: 'Mínimo 10 caracteres, con letras y números.' })
  @IsString()
  @MinLength(10, { message: 'La contraseña debe tener al menos 10 caracteres.' })
  @MaxLength(128)
  passwordNueva!: string;
}
