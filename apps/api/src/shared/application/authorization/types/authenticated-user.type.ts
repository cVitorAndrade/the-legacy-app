export type PlatformRole = 'USER' | 'ADMIN';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  username: string;
  role: PlatformRole;
  sessionId: string;
}
