import crypto from "node:crypto";
import type {
  AuthResponseDto,
  LoginInput,
  RegisterInput,
  UpdatePreferencesInput,
  UserDto,
} from "@timelens/shared";
import type { AppConfig } from "../config.js";
import { AppError } from "../errors.js";
import type { StoredUser, TimeLensRepository } from "../repositories/types.js";
import { hashPassword, signToken, verifyPassword } from "../security.js";

function toPublicUser(user: StoredUser): UserDto {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    timezone: user.timezone,
    theme: user.theme,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class AuthService {
  constructor(
    private readonly repo: TimeLensRepository,
    private readonly config: AppConfig
  ) {}

  async register(input: RegisterInput): Promise<AuthResponseDto> {
    const passwordHash = await hashPassword(input.password);
    const created = await this.repo.createUser({
      id: crypto.randomUUID(),
      email: input.email,
      passwordHash,
      displayName: input.displayName,
      timezone: input.timezone ?? "UTC",
      theme: input.theme ?? "crisp-focus",
    });
    const token = signToken(created, this.config.jwtSecret, this.config.sessionTtlDays);
    return { user: toPublicUser(created), token };
  }

  async login(input: LoginInput): Promise<AuthResponseDto> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }
    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }
    const token = signToken(user, this.config.jwtSecret, this.config.sessionTtlDays);
    return { user: toPublicUser(user), token };
  }

  async getCurrentUser(userId: string): Promise<UserDto> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Session is no longer valid.");
    }
    return toPublicUser(user);
  }

  async updatePreferences(userId: string, input: UpdatePreferencesInput): Promise<UserDto> {
    const updated = await this.repo.updateUser(userId, input);
    if (!updated) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found.");
    }
    return toPublicUser(updated);
  }
}
