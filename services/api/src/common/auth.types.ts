import { Role } from '../generated/prisma/client';

export interface Actor {
  id: string;
  role: Role;
}
