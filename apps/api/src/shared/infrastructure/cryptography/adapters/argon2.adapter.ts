import { hash, verify } from 'argon2';
import { HasherProvider } from 'src/shared/application/cryptography/protocols/hasher.protocol';

export class Argon2Adapter implements HasherProvider {
  async hash(plainText: string): Promise<string> {
    return await hash(plainText);
  }

  async compare(plainText: string, storedHash: string): Promise<boolean> {
    if (!storedHash || !storedHash.startsWith('$argon2')) {
      return false;
    }

    try {
      return await verify(storedHash, plainText);
    } catch {
      return false;
    }
  }
}
