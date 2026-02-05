import { prisma } from "../db/prisma";

export const authRepo = {
  findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  },

  findUserById(id: string) {
    return prisma.user.findUnique({ where: { id } });
  },

  updateUserPassword(id: string, passwordHash: string, mustChangePassword: boolean) {
    return prisma.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword },
    });
  },
};

export default authRepo;
