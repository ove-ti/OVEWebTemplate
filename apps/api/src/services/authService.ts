import { authRepo } from "../repos/authRepo";
import { signToken } from "../utils/jwt";
import { hashPassword, verifyPassword } from "../utils/password";

export class AuthError extends Error {
  status = 401;
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export const authService = {
  async login(email: string, password: string) {
    const user = await authRepo.findUserByEmail(email);

    if (!user || !user.isActive) {
      throw new AuthError("Invalid email or password");
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      throw new AuthError("Invalid email or password");
    }

    const token = signToken({ userId: user.id });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        isActive: user.isActive,
        mfaEnabled: user.mfaEnabled,
        mustChangePassword: user.mustChangePassword,
        createdAt: user.createdAt,
      },
    };
  },

  async getUserById(id: string) {
    const user = await authRepo.findUserById(id);
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      isActive: user.isActive,
      mfaEnabled: user.mfaEnabled,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt,
    };
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await authRepo.findUserById(userId);
    if (!user || !user.isActive) {
      throw new AuthError("Unauthorized");
    }

    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) {
      throw new AuthError("Invalid password");
    }

    const newHash = await hashPassword(newPassword);
    await authRepo.updateUserPassword(user.id, newHash, false);
  },
};
