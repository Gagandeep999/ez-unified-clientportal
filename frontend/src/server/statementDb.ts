import "server-only";

import { adminDataConnect } from "./firebaseAdmin";

// Database calls for statements and Sage. They run through the Admin SDK's
// executeGraphql, like ledgerWrites.ts: most write lists of rows, which the
// generated SDK can't do yet. Each mutation is one transaction.
// scripts/check-sage-graphql.mjs checks every query here against the schema.

async function run<Data>(query: string, variables: Record<string, unknown>) {
  const { data } = await adminDataConnect().executeGraphql<Data, Record<string, unknown>>(query, { variables });
  return data;
}

type Id = { id: string };

export type StatementDocument = {
  id: string;
  storagePath: string;
  displayFilename: string;
  contentType: string;
  sizeBytes: number;
  isActive: boolean;
  category: string | null;
  detail: string | null;
  workspace: Id;
  company: Id | null;
  person: Id | null;
};

export async function getStatementDocument(id: string) {
  const data = await run<{ workspaceDocument: StatementDocument | null; statementMoves: { status: string }[] }>(
    `query GetStatementDocument($id: UUID!) {
      workspaceDocument(id: $id) {
        id
        storagePath
        displayFilename
        contentType
        sizeBytes
        isActive
        category
        detail
        workspace { id }
        company { id }
        person { id }
      }
      statementMoves(where: { documentId: { eq: $id } }, limit: 1) {
        status
      }
    }`,
    { id },
  );
  return { document: data.workspaceDocument, status: data.statementMoves[0]?.status ?? null };
}

export async function listStatementMoves(workspaceId: string) {
  const data = await run<{ statementMoves: { status: string; document: Id }[] }>(
    `query ListStatementMoves($workspaceId: UUID!) {
      statementMoves(where: { workspaceId: { eq: $workspaceId } }, limit: 5000) {
        status
        document { id }
      }
    }`,
    { workspaceId },
  );
  return data.statementMoves;
}

export async function listFormatsNeeded() {
  const data = await run<{
    statementMoves: {
      createdAt: string;
      document: { id: string; displayFilename: string; isActive: boolean };
      workspace: { id: string; name: string; workspaceCode: string; status: string };
    }[];
  }>(
    `query ListFormatsNeeded {
      statementMoves(where: { status: { eq: "FORMAT_NEEDED" } }, orderBy: { createdAt: ASC }, limit: 200) {
        createdAt
        document { id displayFilename isActive }
        workspace { id name workspaceCode status }
      }
    }`,
    {},
  );
  return data.statementMoves;
}

/** Remembers that a PDF's layout has no rules yet (replaces an earlier mark). */
export async function markFormatNeeded(variables: { workspaceId: string; documentId: string; actorId: string }) {
  await run(
    `mutation MarkFormatNeeded($workspaceId: UUID!, $documentId: UUID!, $actorId: String!) @transaction {
      statementMove_deleteMany(where: { documentId: { eq: $documentId }, status: { eq: "FORMAT_NEEDED" } })
      statementMove_insert(
        data: { workspaceId: $workspaceId, documentId: $documentId, status: "FORMAT_NEEDED", actorId: $actorId }
      )
    }`,
    variables,
  );
}

export type KnownRow = { transactionDate: string; postedDate: string | null; amount: number; accountName: string };

export async function listKnownTransactions(bookKey: string, from: string, to: string) {
  const data = await run<{ ledgerTransactions: KnownRow[] }>(
    `query ListKnownTransactions($bookKey: String!, $from: Date!, $to: Date!) {
      ledgerTransactions(
        where: { bookKey: { eq: $bookKey }, transactionDate: { ge: $from, le: $to } }
        limit: 50000
      ) {
        transactionDate
        postedDate
        amount
        accountName
      }
    }`,
    { bookKey, from, to },
  );
  return data.ledgerTransactions;
}

export type NewTransaction = {
  workspaceId: string;
  companyId: string | null;
  personId: string | null;
  bookKey: string;
  ledgerImportId: string;
  rowNumber: number;
  transactionDate: string;
  postedDate: string | null;
  description: string;
  amount: number;
  accountName: string;
  fingerprint: string;
  categoryId?: string;
};

/** The import, its transactions and the link to the document, all or nothing. */
export async function createStatementImport(variables: {
  id: string;
  entityId: string;
  workspaceId: string;
  companyId: string | null;
  personId: string | null;
  bookKey: string;
  accountName: string;
  accountKind: string;
  fileName: string;
  rowCount: number;
  skippedCount: number;
  rows: NewTransaction[];
  documentId: string;
  reader: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  openingCents: number | null;
  closingCents: number | null;
  differenceCents: number | null;
  approvalReason: string | null;
  actorId: string;
  metadata: Record<string, unknown>;
}) {
  await run(
    `mutation CreateStatementImport(
      $id: UUID!
      $entityId: String!
      $workspaceId: UUID!
      $companyId: UUID
      $personId: UUID
      $bookKey: String!
      $accountName: String!
      $accountKind: String!
      $fileName: String!
      $rowCount: Int!
      $skippedCount: Int!
      $rows: [LedgerTransaction_Data!]!
      $documentId: UUID!
      $reader: String
      $periodStart: Date
      $periodEnd: Date
      $openingCents: Int
      $closingCents: Int
      $differenceCents: Int
      $approvalReason: String
      $actorId: String!
      $metadata: Any
    ) @transaction {
      statementMove_deleteMany(where: { documentId: { eq: $documentId }, status: { eq: "FORMAT_NEEDED" } })
      ledgerImport_insert(
        data: {
          id: $id
          workspaceId: $workspaceId
          companyId: $companyId
          personId: $personId
          bookKey: $bookKey
          accountName: $accountName
          accountKind: $accountKind
          fileName: $fileName
          rowCount: $rowCount
          skippedCount: $skippedCount
          uploadedById: $actorId
        }
      )
      ledgerTransaction_insertMany(data: $rows)
      statementMove_insert(
        data: {
          workspaceId: $workspaceId
          documentId: $documentId
          status: "MOVED"
          ledgerImportId: $id
          reader: $reader
          periodStart: $periodStart
          periodEnd: $periodEnd
          openingCents: $openingCents
          closingCents: $closingCents
          differenceCents: $differenceCents
          approvalReason: $approvalReason
          actorId: $actorId
        }
      )
      auditEvent_insert(
        data: {
          actorId: $actorId
          workspaceId: $workspaceId
          action: "statement.move"
          entityType: "LedgerImport"
          entityId: $entityId
          metadata: $metadata
        }
      )
    }`,
    variables,
  );
}

// --- Sage ---------------------------------------------------------------

export type SageImport = {
  id: string;
  accountName: string;
  accountKind: string | null;
  fileName: string | null;
  rowCount: number;
  createdAt: string;
};

export type SageFileRow = {
  id: string;
  fileName: string;
  accountName: string;
  purchaseCount: number;
  saleCount: number;
  purchaseCents: number;
  saleCents: number;
  createdAt: string;
  importedAt: string | null;
  replacedAt: string | null;
  createdBy: { email: string };
  ledgerImport: Id;
};

export type MapperRuleRow = { id: string; pattern: string; vendor: string; item: string };

export async function getSageBook(bookKey: string) {
  return run<{ ledgerImports: SageImport[]; sageMapperRules: MapperRuleRow[]; sageFiles: SageFileRow[] }>(
    `query GetSageBook($bookKey: String!) {
      ledgerImports(where: { bookKey: { eq: $bookKey } }, orderBy: { createdAt: DESC }, limit: 300) {
        id
        accountName
        accountKind
        fileName
        rowCount
        createdAt
      }
      sageMapperRules(where: { bookKey: { eq: $bookKey } }, orderBy: { pattern: ASC }, limit: 5000) {
        id
        pattern
        vendor
        item
      }
      sageFiles(where: { bookKey: { eq: $bookKey } }, orderBy: { createdAt: DESC }, limit: 500) {
        id
        fileName
        accountName
        purchaseCount
        saleCount
        purchaseCents
        saleCents
        createdAt
        importedAt
        replacedAt
        createdBy { email }
        ledgerImport { id }
      }
    }`,
    { bookKey },
  );
}

export type SageTransaction = {
  id: string;
  rowNumber: number;
  transactionDate: string;
  description: string;
  amount: number;
  note: string | null;
  category: { name: string } | null;
};

export type SageDetailRow = {
  transaction: Id;
  vendor: string;
  item: string;
  taxCode: string;
  include: boolean;
  isSale: boolean;
  invoiceNumber: string | null;
  sageFile: { id: string; importedAt: string | null; replacedAt: string | null } | null;
};

/** One imported statement: its transactions and how each goes into Sage. */
export async function getSageStatement(bookKey: string, importId: string) {
  return run<{
    ledgerImport: (SageImport & { bookKey: string }) | null;
    ledgerTransactions: SageTransaction[];
    sageDetails: SageDetailRow[];
  }>(
    `query GetSageStatement($bookKey: String!, $importId: UUID!) {
      ledgerImport(id: $importId) {
        id
        bookKey
        accountName
        accountKind
        fileName
        rowCount
        createdAt
      }
      ledgerTransactions(
        where: { bookKey: { eq: $bookKey }, ledgerImportId: { eq: $importId } }
        orderBy: { rowNumber: ASC }
        limit: 10000
      ) {
        id
        rowNumber
        transactionDate
        description
        amount
        note
        category { name }
      }
      sageDetails(
        where: { bookKey: { eq: $bookKey }, transaction: { ledgerImportId: { eq: $importId } } }
        limit: 10000
      ) {
        transaction { id }
        vendor
        item
        taxCode
        include
        isSale
        invoiceNumber
        sageFile { id importedAt replacedAt }
      }
    }`,
    { bookKey, importId },
  );
}

/** How vendors were treated before, newest first, for suggestions. */
export async function listPastDetails(bookKey: string, before: string) {
  const data = await run<{ sageDetails: { vendor: string; taxCode: string; include: boolean }[] }>(
    `query ListPastDetails($bookKey: String!, $before: Date!) {
      sageDetails(
        where: { bookKey: { eq: $bookKey }, vendor: { ne: "" }, transaction: { transactionDate: { lt: $before } } }
        orderBy: { updatedAt: DESC }
        limit: 5000
      ) {
        vendor
        taxCode
        include
      }
    }`,
    { bookKey, before },
  );
  return data.sageDetails;
}

export type SageDetailWrite = {
  transactionId: string;
  workspaceId: string;
  bookKey: string;
  vendor: string;
  item: string;
  taxCode: string;
  include: boolean;
  isSale: boolean;
  invoiceNumber: string | null;
  sageFileId: string | null;
  updatedById: string;
  updatedAt: string;
};

/**
 * Creates or replaces the Sage details of some transactions. An IMP file
 * already made from the statement no longer matches, so it is retired.
 */
export async function saveSageDetails(importId: string, rows: SageDetailWrite[]) {
  if (rows.length === 0) return;
  await run(
    `mutation SaveSageDetails($importId: UUID!, $rows: [SageDetail_Data!]!) @transaction {
      sageFile_updateMany(
        where: { ledgerImportId: { eq: $importId }, importedAt: { isNull: true }, replacedAt: { isNull: true } }
        data: { replacedAt_expr: "request.time" }
      )
      sageDetail_upsertMany(data: $rows)
    }`,
    { importId, rows },
  );
}

/** Forgets what was typed for a statement, so the mapper fills it again. */
export async function clearSageDetails(importId: string) {
  await run(
    `mutation ClearSageDetails($importId: UUID!) @transaction {
      sageFile_updateMany(
        where: { ledgerImportId: { eq: $importId }, importedAt: { isNull: true }, replacedAt: { isNull: true } }
        data: { replacedAt_expr: "request.time" }
      )
      sageDetail_deleteMany(where: { transaction: { ledgerImportId: { eq: $importId } } })
    }`,
    { importId },
  );
}

export async function listInvoiceNumbers(bookKey: string, exceptImportId: string, from: string, to: string) {
  const data = await run<{ sageDetails: { vendor: string; invoiceNumber: string | null }[] }>(
    `query ListInvoiceNumbers($bookKey: String!, $importId: UUID!, $from: Date!, $to: Date!) {
      sageDetails(
        where: {
          bookKey: { eq: $bookKey }
          sageFileId: { isNull: false }
          transaction: { ledgerImportId: { ne: $importId }, transactionDate: { ge: $from, le: $to } }
        }
        limit: 50000
      ) {
        vendor
        invoiceNumber
      }
    }`,
    { bookKey, importId: exceptImportId, from, to },
  );
  return data.sageDetails;
}

export async function addMapperRules(
  rows: { workspaceId: string; bookKey: string; pattern: string; vendor: string; item: string; createdById: string }[],
) {
  if (rows.length === 0) return;
  const [{ bookKey }] = rows;
  // A text already in the mapper gets its new vendor and item.
  await run(
    `mutation AddMapperRules($bookKey: String!, $patterns: [String!]!, $rows: [SageMapperRule_Data!]!) @transaction {
      sageMapperRule_deleteMany(where: { bookKey: { eq: $bookKey }, pattern: { in: $patterns } })
      sageMapperRule_insertMany(data: $rows)
    }`,
    { bookKey, patterns: rows.map((row) => row.pattern), rows },
  );
}

export async function deleteMapperRule(bookKey: string, id: string) {
  await run(
    `mutation DeleteMapperRule($bookKey: String!, $id: UUID!) {
      sageMapperRule_deleteMany(where: { bookKey: { eq: $bookKey }, id: { eq: $id } })
    }`,
    { bookKey, id },
  );
}

/** Records an IMP file, marks the one it replaces, and numbers its rows. */
export async function createSageFile(variables: {
  id: string;
  entityId: string;
  workspaceId: string;
  bookKey: string;
  importId: string;
  accountName: string;
  fileName: string;
  storagePath: string;
  purchaseCount: number;
  saleCount: number;
  purchaseCents: number;
  saleCents: number;
  /** Every row of the statement, so rows unticked since keep no number. */
  details: SageDetailWrite[];
  actorId: string;
  metadata: Record<string, unknown>;
}) {
  await run(
    `mutation CreateSageFile(
      $id: UUID!
      $entityId: String!
      $workspaceId: UUID!
      $bookKey: String!
      $importId: UUID!
      $accountName: String!
      $fileName: String!
      $storagePath: String!
      $purchaseCount: Int!
      $saleCount: Int!
      $purchaseCents: Int!
      $saleCents: Int!
      $details: [SageDetail_Data!]!
      $actorId: String!
      $metadata: Any
    ) @transaction {
      sageFile_updateMany(
        where: { ledgerImportId: { eq: $importId }, replacedAt: { isNull: true } }
        data: { replacedAt_expr: "request.time" }
      )
      sageFile_insert(
        data: {
          id: $id
          workspaceId: $workspaceId
          bookKey: $bookKey
          ledgerImportId: $importId
          accountName: $accountName
          fileName: $fileName
          storagePath: $storagePath
          purchaseCount: $purchaseCount
          saleCount: $saleCount
          purchaseCents: $purchaseCents
          saleCents: $saleCents
          createdById: $actorId
        }
      )
      sageDetail_upsertMany(data: $details)
      auditEvent_insert(
        data: {
          actorId: $actorId
          workspaceId: $workspaceId
          action: "sage.file.create"
          entityType: "SageFile"
          entityId: $entityId
          metadata: $metadata
        }
      )
    }`,
    variables,
  );
}

export async function getSageFile(id: string) {
  const data = await run<{
    sageFile:
      | {
          id: string;
          bookKey: string;
          fileName: string;
          storagePath: string;
          importedAt: string | null;
          replacedAt: string | null;
          workspace: Id;
        }
      | null;
  }>(
    `query GetSageFile($id: UUID!) {
      sageFile(id: $id) {
        id
        bookKey
        fileName
        storagePath
        importedAt
        replacedAt
        workspace { id }
      }
    }`,
    { id },
  );
  return data.sageFile;
}

/** imported: mark as imported into Sage (locks its rows), or unlock them. */
export async function setSageFileImported(
  imported: boolean,
  variables: { id: string; entityId: string; workspaceId: string; actorId: string; metadata: Record<string, unknown> },
) {
  const data = imported
    ? `importedAt_expr: "request.time", importedById: $actorId`
    : `importedAt: null, importedById: null`;
  await run(
    `mutation SetSageFileImported(
      $id: UUID!
      $entityId: String!
      $workspaceId: UUID!
      $actorId: String!
      $metadata: Any
    ) @transaction {
      sageFile_update(id: $id, data: { ${data} })
      auditEvent_insert(
        data: {
          actorId: $actorId
          workspaceId: $workspaceId
          action: "${imported ? "sage.file.imported" : "sage.file.unlocked"}"
          entityType: "SageFile"
          entityId: $entityId
          metadata: $metadata
        }
      )
    }`,
    variables,
  );
}

/** The Sage files these transactions are in. */
export async function listFilesOfTransactions(ids: string[]) {
  const data = await run<{ sageDetails: { sageFile: { id: string; importedAt: string | null } | null }[] }>(
    `query ListFilesOfTransactions($ids: [UUID!]!) {
      sageDetails(where: { transactionId: { in: $ids }, sageFileId: { isNull: false } }, limit: 5000) {
        sageFile { id importedAt }
      }
    }`,
    { ids },
  );
  return data.sageDetails.flatMap((row) => (row.sageFile ? [row.sageFile] : []));
}

export async function listFilesOfImport(importId: string) {
  const data = await run<{ sageFiles: { storagePath: string; importedAt: string | null }[] }>(
    `query ListFilesOfImport($importId: UUID!) {
      sageFiles(where: { ledgerImportId: { eq: $importId } }, limit: 500) {
        storagePath
        importedAt
      }
    }`,
    { importId },
  );
  return data.sageFiles;
}

/** Undoes an import with everything that hangs from it. */
export async function undoImport(variables: {
  id: string;
  entityId: string;
  workspaceId: string;
  actorId: string;
  metadata: Record<string, unknown>;
}) {
  await run(
    `mutation UndoImport(
      $id: UUID!
      $entityId: String!
      $workspaceId: UUID!
      $actorId: String!
      $metadata: Any
    ) @transaction {
      sageDetail_deleteMany(where: { transaction: { ledgerImportId: { eq: $id } } })
      sageFile_deleteMany(where: { ledgerImportId: { eq: $id } })
      statementMove_deleteMany(where: { ledgerImportId: { eq: $id } })
      ledgerCategoryEvent_deleteMany(where: { transaction: { ledgerImportId: { eq: $id } } })
      ledgerTransaction_deleteMany(where: { ledgerImportId: { eq: $id } })
      ledgerImport_delete(id: $id)
      auditEvent_insert(
        data: {
          actorId: $actorId
          workspaceId: $workspaceId
          action: "ledger.import.delete"
          entityType: "LedgerImport"
          entityId: $entityId
          metadata: $metadata
        }
      )
    }`,
    variables,
  );
}

/** Deletes transactions. Their IMP files no longer match, so they are retired. */
export async function removeTransactions(variables: {
  ids: string[];
  fileIds: string[];
  workspaceId: string;
  actorId: string;
  metadata: Record<string, unknown>;
}) {
  await run(
    `mutation RemoveTransactions(
      $ids: [UUID!]!
      $fileIds: [UUID!]!
      $workspaceId: UUID!
      $actorId: String!
      $metadata: Any
    ) @transaction {
      sageFile_updateMany(where: { id: { in: $fileIds } }, data: { replacedAt_expr: "request.time" })
      sageDetail_deleteMany(where: { transactionId: { in: $ids } })
      ledgerCategoryEvent_deleteMany(where: { transactionId: { in: $ids } })
      ledgerTransaction_deleteMany(where: { id: { in: $ids } })
      auditEvent_insert(
        data: {
          actorId: $actorId
          workspaceId: $workspaceId
          action: "ledger.delete"
          entityType: "LedgerTransaction"
          entityId: "bulk"
          metadata: $metadata
        }
      )
    }`,
    variables,
  );
}
