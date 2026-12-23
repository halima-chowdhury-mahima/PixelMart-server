
import type { Request, Response, NextFunction } from "express";

export type UserRole = "Buyer" | "Seller" | "Admin";

export interface AuthenticatedUser {
  id: string;
  email?: string;
  name?: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

let jwks: unknown;

const getAuthConfig = async () => {
  const authUrl = process.env.BETTER_AUTH_URL;

  if (!authUrl) {
    throw new Error("BETTER_AUTH_URL is missing from server .env");
  }

  const { createRemoteJWKSet } = await import("jose");

  if (!jwks) {
    jwks = createRemoteJWKSet(
      new URL("/api/auth/jwks", authUrl)
    );
  }

  return {
    authUrl,
    JWKS: jwks as ReturnType<typeof createRemoteJWKSet>,
  };
};

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const token = authorization.slice(7);

    const [{ jwtVerify }, { authUrl, JWKS }] = await Promise.all([
      import("jose"),
      getAuthConfig(),
    ]);

    const { payload } = await jwtVerify(token, JWKS, {
      issuer: authUrl,
      audience: authUrl,
    });

    const role = payload.role;

    const userId =
      typeof payload.sub === "string"
        ? payload.sub
        : typeof payload.id === "string"
          ? payload.id
          : undefined;

    if (
      !userId ||
      (role !== "Buyer" && role !== "Seller" && role !== "Admin")
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token or role.",
      });
      return;
    }

    req.user = {
      id: userId,
      email:
        typeof payload.email === "string"
          ? payload.email
          : undefined,
      name:
        typeof payload.name === "string"
          ? payload.name
          : undefined,
      role,
    };

    next();
  } catch (error) {
    console.error("Authentication error:", error);

    res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
  }
};
