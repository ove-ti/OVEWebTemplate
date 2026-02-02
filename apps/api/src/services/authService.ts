import { authRepo } from "../repos/authRepo";
import { signToken } from "../utils/jwt";
import { verifyPassword } from "../utils/password";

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

    // Don't leak whether email exists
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
        createdAt: user.createdAt,
      },
    };
  },
};
