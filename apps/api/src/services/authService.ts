import { authRepo } from "../repos/authRepo";
import { signToken, verifyToken } from "../utils/jwt";
import { hashPassword, verifyPassword } from "../utils/password";
import { getDuoClient, getDuoPreauthExpiresIn, isDuoConfigured } from "../utils/duo";

export class AuthError extends Error {
  status = 401;
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export const authService = {
  async login(
    email: string,
    password: string
  ): Promise<
    | { mfaRequired: true; authUrl: string; mfaToken: string }
    | {
        mfaRequired: false;
        token: string;
        user: {
          id: string;
          email: string;
          isActive: boolean;
          mfaEnabled: boolean;
          mustChangePassword: boolean;
          createdAt: Date;
        };
      }
  > {
    const user = await authRepo.findUserByEmail(email);

    if (!user || !user.isActive) {
      throw new AuthError("Invalid email or password");
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      throw new AuthError("Invalid email or password");
    }

    if (user.mfaEnabled) {
      if (!isDuoConfigured()) {
        throw new AuthError("MFA not configured");
      }

      const duoClient = getDuoClient();
      let authUrl: string;
      let state: string;
      const username = user.username ?? user.email;

      try {
        await duoClient.healthCheck();
        state = duoClient.generateState();
        authUrl = await duoClient.createAuthUrl(username, state);
      } catch (err) {
        console.error("Duo MFA error during login", err);
        throw new AuthError("MFA unavailable");
      }

      const mfaToken = signToken(
        { type: "mfa", userId: user.id, state, username },
        getDuoPreauthExpiresIn()
      );

      return { mfaRequired: true, authUrl, mfaToken };
    }

    const token = signToken({ userId: user.id, mfa: true });

    return {
      mfaRequired: false,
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

  async finalizeMfa(duoCode: string, state: string, mfaToken: string) {
    const payload = verifyToken<{
      type?: string;
      userId: string;
      state: string;
      username: string;
    }>(mfaToken);

    if (payload?.type !== "mfa") {
      throw new AuthError("Invalid MFA session");
    }
    if (payload.state !== state) {
      throw new AuthError("Invalid MFA state");
    }

    const user = await authRepo.findUserById(payload.userId);
    if (!user || !user.isActive || !user.mfaEnabled) {
      throw new AuthError("Unauthorized");
    }

    const duoClient = getDuoClient();
    const result = await duoClient.exchangeAuthorizationCodeFor2FAResult(
      duoCode,
      payload.username
    );

    const authResult = (result as any)?.auth_result;
    const allowed =
      !authResult || authResult.result === "allow" || authResult.status === "allow";

    if (!allowed) {
      throw new AuthError("MFA denied");
    }

    const token = signToken({ userId: payload.userId, mfa: true });
    return { token };
  },
};
