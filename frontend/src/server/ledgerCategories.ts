import "server-only";

import { getLedgerCategoryForServer } from "@dataconnect/admin-generated";
import { adminDataConnect } from "./firebaseAdmin";
import { ApiError, isUuid } from "./http";
import type { Book } from "./ledger";

/** A category that belongs to this book. */
export async function loadBookCategory(id: unknown, book: Book) {
  if (typeof id !== "string" || !isUuid(id)) throw new ApiError(400, "invalid_field", "Choose a category.");
  const { data } = await getLedgerCategoryForServer(adminDataConnect(), { id });
  const category = data.ledgerCategory;
  if (!category || category.bookKey !== book.bookKey) {
    throw new ApiError(404, "not_found", "Category not found.");
  }
  return category;
}
