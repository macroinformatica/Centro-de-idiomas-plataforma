import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: 'Ingresa tu número de documento.' })
  @MaxLength(15)
  nroDoc: string;

  @IsString()
  @IsNotEmpty({ message: 'Ingresa tu contraseña.' })
  password: string;
}
