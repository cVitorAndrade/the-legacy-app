import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class LocalRegisterRequestDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Endereço de e-mail inválido.' })
  @IsNotEmpty({ message: 'O e-mail é obrigatório.' })
  @MaxLength(254, { message: 'O e-mail deve ter no máximo 254 caracteres.' })
  email!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'O nome deve ser um texto válido.' })
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  @MinLength(4, { message: 'O nome deve ter no mínimo 4 caracteres.' })
  @MaxLength(100, { message: 'O nome deve ter no máximo 100 caracteres.' })
  name!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'O nome de usuário deve ser um texto válido.' })
  @IsNotEmpty({ message: 'O nome de usuário é obrigatório.' })
  @MinLength(4, {
    message: 'O nome de usuário deve ter no mínimo 4 caracteres.',
  })
  @MaxLength(64, {
    message: 'O nome de usuário deve ter no máximo 64 caracteres.',
  })
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      'O nome de usuário deve conter apenas letras, números, ponto, hífen ou sublinhado.',
  })
  username!: string;

  @IsString({ message: 'A senha deve ser um texto válido.' })
  @IsNotEmpty({ message: 'A senha é obrigatória.' })
  @MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres.' })
  @MaxLength(64, { message: 'A senha deve ter no máximo 64 caracteres.' })
  password!: string;
}
