import "server-only";

/**
 * The shared marketing demo. Its login carries the Firebase custom claim
 * `demo: true` (set by scripts/setup-demo.mjs) and can only read. Its client
 * uses this code and is left out of staff Deadlines / Needs attention.
 */
export const DEMO_WORKSPACE_CODE = "DMO";

/** POST routes that only read (so the demo may use them). */
const READ_ONLY_POSTS = [/^\/api\/workspaces\/[^/]+\/ledger\/export$/];

export function isReadRequest(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const path = new URL(request.url).pathname;
  return request.method === "POST" && READ_ONLY_POSTS.some((pattern) => pattern.test(path));
}

export function isDemoWorkspace(workspace: { workspaceCode?: string | null }) {
  return workspace.workspaceCode === DEMO_WORKSPACE_CODE;
}
