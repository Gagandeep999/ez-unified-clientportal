import "server-only";

import { adminDataConnect } from "./firebaseAdmin";

// Writes that take a list of rows. The generated SDK can't use list-of-row
// ("_Data") inputs yet, so these run through the Admin SDK's executeGraphql,
// still as one transaction each.

type LedgerCategoryRow = {
  workspaceId: string;
  companyId: string | null;
  personId: string | null;
  bookKey: string;
  name: string;
  sortOrder: number;
};

export async function createLedgerCategories(rows: LedgerCategoryRow[]) {
  await adminDataConnect().executeGraphql(
    `mutation CreateLedgerCategories($rows: [LedgerCategory_Data!]!) @transaction {
      ledgerCategory_insertMany(data: $rows)
    }`,
    { variables: { rows } },
  );
}

type LedgerTransactionRow = {
  workspaceId: string;
  companyId: string | null;
  personId: string | null;
  bookKey: string;
  ledgerImportId: string;
  rowNumber: number;
  transactionDate: string;
  description: string;
  amount: number;
  accountName: string;
  fingerprint: string;
  categoryId?: string;
};

export async function createLedgerImport(variables: {
  id: string;
  workspaceId: string;
  companyId: string | null;
  personId: string | null;
  bookKey: string;
  formatId: string | null;
  accountName: string;
  fileName: string | null;
  rowCount: number;
  skippedCount: number;
  rows: LedgerTransactionRow[];
  actorId: string;
}) {
  await adminDataConnect().executeGraphql(
    `mutation CreateLedgerImport(
      $id: UUID!
      $entityId: String!
      $workspaceId: UUID!
      $companyId: UUID
      $personId: UUID
      $bookKey: String!
      $formatId: UUID
      $accountName: String!
      $fileName: String
      $rowCount: Int!
      $skippedCount: Int!
      $rows: [LedgerTransaction_Data!]!
      $actorId: String!
      $metadata: Any
    ) @transaction {
      ledgerImport_insert(
        data: {
          id: $id
          workspaceId: $workspaceId
          companyId: $companyId
          personId: $personId
          bookKey: $bookKey
          formatId: $formatId
          accountName: $accountName
          fileName: $fileName
          rowCount: $rowCount
          skippedCount: $skippedCount
          uploadedById: $actorId
        }
      )
      ledgerTransaction_insertMany(data: $rows)
      auditEvent_insert(
        data: {
          actorId: $actorId
          workspaceId: $workspaceId
          action: "ledger.import"
          entityType: "LedgerImport"
          entityId: $entityId
          metadata: $metadata
        }
      )
    }`,
    {
      variables: {
        ...variables,
        entityId: variables.id,
        // Shown in the activity log, and kept even if the import is undone.
        metadata: {
          fileName: variables.fileName,
          accountName: variables.accountName,
          rowCount: variables.rowCount,
          skippedCount: variables.skippedCount,
        },
      },
    },
  );
}

type CategoryEventRow = {
  transactionId: string;
  workspaceId: string;
  actorId: string;
  oldCategoryId?: string;
  newCategoryId?: string;
};

/** Sets the category of several transactions and records each change. */
export async function categorizeLedgerTransactions(variables: {
  ids: string[];
  categoryId: string | null;
  events: CategoryEventRow[];
  actorId: string;
}) {
  await adminDataConnect().executeGraphql(
    `mutation CategorizeLedgerTransactions(
      $ids: [UUID!]!
      $categoryId: UUID
      $events: [LedgerCategoryEvent_Data!]!
      $actorId: String!
    ) @transaction {
      ledgerTransaction_updateMany(
        where: { id: { in: $ids } }
        data: {
          categoryId: $categoryId
          categorizedById: $actorId
          categorizedAt_expr: "request.time"
          updatedAt_expr: "request.time"
        }
      )
      ledgerCategoryEvent_insertMany(data: $events)
    }`,
    { variables },
  );
}

/** Sets "sales tax included" on several transactions at once. */
export async function setLedgerTaxIncluded(ids: string[], taxIncluded: boolean) {
  await adminDataConnect().executeGraphql(
    `mutation SetLedgerTaxIncluded($ids: [UUID!]!, $taxIncluded: Boolean!) @transaction {
      ledgerTransaction_updateMany(
        where: { id: { in: $ids } }
        data: { taxIncluded: $taxIncluded, updatedAt_expr: "request.time" }
      )
    }`,
    { variables: { ids, taxIncluded } },
  );
}
