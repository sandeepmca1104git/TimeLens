import crypto from "node:crypto";
import {
  DEFAULT_CATEGORIES,
  type CategoryDto,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "@timelens/shared";
import { AppError } from "../errors.js";
import type { TimeLensRepository } from "../repositories/types.js";

export class CategoryService {
  constructor(private readonly repo: TimeLensRepository) {}

  /**
   * Idempotently seed the default Phase 2 categories (including Time-Leak)
   * if the user does not have any categories yet (covers both new & existing Phase 1 users).
   */
  async ensureDefaultCategories(userId: string): Promise<CategoryDto[]> {
    const existing = await this.repo.listCategories(userId, true);
    if (existing.length > 0) {
      return existing.filter((c) => c.archivedAt === null);
    }

    const created: CategoryDto[] = [];
    for (const tpl of DEFAULT_CATEGORIES) {
      const cat = await this.repo.createCategory({
        id: crypto.randomUUID(),
        userId,
        name: tpl.name,
        kind: tpl.kind,
        colorToken: tpl.colorToken,
        isDefault: true,
        sortOrder: tpl.sortOrder,
      });
      created.push(cat);
    }
    return created;
  }

  async listCategories(userId: string): Promise<CategoryDto[]> {
    return this.ensureDefaultCategories(userId);
  }

  async createCategory(userId: string, input: CreateCategoryInput): Promise<CategoryDto> {
    const existing = await this.ensureDefaultCategories(userId);
    const maxSort = existing.reduce((max, c) => Math.max(max, c.sortOrder), 0);
    return this.repo.createCategory({
      id: input.id ?? crypto.randomUUID(),
      userId,
      name: input.name,
      kind: input.kind ?? "productive",
      colorToken: input.colorToken ?? "indigo",
      isDefault: false,
      sortOrder: input.sortOrder ?? maxSort + 10,
    });
  }

  async updateCategory(
    userId: string,
    categoryId: string,
    input: UpdateCategoryInput
  ): Promise<CategoryDto> {
    const updated = await this.repo.updateCategory(userId, categoryId, input);
    if (!updated) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found.");
    }
    return updated;
  }

  async archiveCategory(userId: string, categoryId: string): Promise<CategoryDto> {
    const archived = await this.repo.archiveCategory(userId, categoryId);
    if (!archived) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found.");
    }
    return archived;
  }
}
