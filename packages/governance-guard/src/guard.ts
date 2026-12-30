import {
  DEFAULT_MAX_HANDOFFS,
  type ActionKind,
  type ActionRequest,
  type AllowReasonCode,
  type ApprovalReasonCode,
  type AuditEntry,
  type Capability,
  type DenyReasonCode,
  type GuardPolicy,
  type GuardVerdict,
  type OwnerApproval,
  type PrepareDraftResult,
  type PreparedDraft,
  type SensitiveActionKind
} from "./types.js";

export function isSensitiveAction(action: ActionKind): action is SensitiveActionKind {
  switch (action) {
    case "send":
    case "payment":
    case "deploy":
    case "destructive":
      return true;
    case "read":
    case "write":
      return false;
  }
}

function hasCapability(capabilities: readonly Capability[], required: Capability): boolean {
  return capabilities.includes(required);
}

function parseTimestamp(iso: string): number | null {
  if (iso.trim().length === 0) {
    return null;
  }
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function buildAudit(
  request: ActionRequest,
  evaluatedAt: string,
  verdict: AuditEntry["verdict"],
  reasonCode: AuditEntry["reasonCode"],
  sideEffectsPermitted: boolean
): AuditEntry {
  return {
    requestId: request.requestId,
    taskId: request.handoffs.taskId,
    agentId: request.agent.id,
    agentRole: request.agent.role,
    stage: request.stage,
    action: request.action,
    target: request.target,
    handoffCount: Math.max(0, request.handoffs.chain.length - 1),
    verdict,
    reasonCode,
    sideEffectsPermitted,
    evaluatedAt
  };
}

function deny(
  request: ActionRequest,
  evaluatedAt: string,
  reasonCode: DenyReasonCode,
  message: string
): Extract<GuardVerdict, { readonly verdict: "DENY" }> {
  return {
    verdict: "DENY",
    reasonCode,
    sideEffectsPermitted: false,
    message,
    audit: buildAudit(request, evaluatedAt, "DENY", reasonCode, false)
  };
}

function requireApproval(
  request: ActionRequest,
  evaluatedAt: string,
  reasonCode: ApprovalReasonCode,
  message: string
): Extract<GuardVerdict, { readonly verdict: "REQUIRE_OWNER_APPROVAL" }> {
  return {
    verdict: "REQUIRE_OWNER_APPROVAL",
    reasonCode,
    sideEffectsPermitted: false,
    message,
    audit: buildAudit(request, evaluatedAt, "REQUIRE_OWNER_APPROVAL", reasonCode, false)
  };
}

function allow(
  request: ActionRequest,
  evaluatedAt: string,
  reasonCode: AllowReasonCode,
  sideEffectsPermitted: boolean,
  message: string
): Extract<GuardVerdict, { readonly verdict: "ALLOW" }> {
  return {
    verdict: "ALLOW",
    reasonCode,
    sideEffectsPermitted,
    message,
    audit: buildAudit(request, evaluatedAt, "ALLOW", reasonCode, sideEffectsPermitted)
  };
}

function checkHandoffs(
  request: ActionRequest,
  policy: GuardPolicy,
  evaluatedAt: string
): Extract<GuardVerdict, { readonly verdict: "DENY" }> | null {
  const { chain, taskId } = request.handoffs;
  if (chain.length === 0 || taskId.trim().length === 0) {
    return deny(
      request,
      evaluatedAt,
      "INVALID_HANDOFF_CHAIN",
      "Handoff chain must include a non-empty taskId and at least the acting agent."
    );
  }

  const lastAgent = chain[chain.length - 1];
  if (lastAgent !== request.agent.id) {
    return deny(
      request,
      evaluatedAt,
      "INVALID_HANDOFF_CHAIN",
      `Acting agent "${request.agent.id}" must be the current owner at the end of the handoff chain (found "${lastAgent ?? ""}").`
    );
  }

  const seen = new Set<string>();
  for (const agentId of chain) {
    if (seen.has(agentId)) {
      return deny(
        request,
        evaluatedAt,
        "HANDOFF_LOOP_DETECTED",
        `Handoff loop detected for task "${taskId}": agent "${agentId}" appears more than once in the chain.`
      );
    }
    seen.add(agentId);
  }

  const maxHandoffs = Math.max(0, policy.maxHandoffs ?? DEFAULT_MAX_HANDOFFS);
  const handoffCount = chain.length - 1;
  if (handoffCount > maxHandoffs) {
    return deny(
      request,
      evaluatedAt,
      "HANDOFF_LIMIT_EXCEEDED",
      `Task "${taskId}" reached ${handoffCount} handoffs, exceeding the maximum of ${maxHandoffs}. Escalate to the owner.`
    );
  }

  return null;
}

function checkApproval(
  request: ActionRequest,
  policy: GuardPolicy,
  evaluatedAt: string
): GuardVerdict | null {
  const { approval } = request;
  if (approval === undefined) {
    return requireApproval(
      request,
      evaluatedAt,
      "MISSING_OWNER_APPROVAL",
      `Sensitive action "${request.action}" on "${request.target}" requires direct written approval from owner "${policy.ownerId}".`
    );
  }

  if (approval.source === "agent_relayed") {
    return deny(
      request,
      evaluatedAt,
      "RELAYED_APPROVAL_REJECTED",
      "Approvals relayed by another agent are not valid. The owner must approve directly."
    );
  }

  if (approval.source === "reaction" || approval.source === "voice") {
    return deny(
      request,
      evaluatedAt,
      "NON_WRITTEN_APPROVAL_REJECTED",
      `Approval source "${approval.source}" is not valid for sensitive actions. Explicit written owner approval is required.`
    );
  }

  if (approval.approvedBy !== policy.ownerId) {
    return deny(
      request,
      evaluatedAt,
      "APPROVAL_OWNER_MISMATCH",
      `Approval was granted by "${approval.approvedBy}", but policy requires owner "${policy.ownerId}".`
    );
  }

  const requireConversationMatch = policy.requireConversationMatch ?? true;
  if (requireConversationMatch && approval.conversationAgentId !== request.agent.id) {
    return deny(
      request,
      evaluatedAt,
      "APPROVAL_CONVERSATION_MISMATCH",
      `Approval was recorded in agent "${approval.conversationAgentId}" conversation, not acting agent "${request.agent.id}".`
    );
  }

  if (approval.action !== request.action || approval.target !== request.target) {
    return deny(
      request,
      evaluatedAt,
      "APPROVAL_SCOPE_MISMATCH",
      `Approval covers ("${approval.action}", "${approval.target}"), which does not match ("${request.action}", "${request.target}").`
    );
  }

  if (
    request.contentHash !== undefined &&
    approval.contentHash !== request.contentHash
  ) {
    return deny(
      request,
      evaluatedAt,
      "APPROVAL_CONTENT_MISMATCH",
      "Approved content hash does not match the current payload. Request fresh owner approval."
    );
  }

  const nowMs = parseTimestamp(evaluatedAt);
  const issuedMs = parseTimestamp(approval.issuedAt);
  const expiresMs = parseTimestamp(approval.expiresAt);
  if (nowMs === null || issuedMs === null || expiresMs === null || expiresMs <= issuedMs) {
    return deny(
      request,
      evaluatedAt,
      "APPROVAL_INVALID_TIMESTAMP",
      "Approval timestamps are malformed or have expiresAt <= issuedAt."
    );
  }

  if (nowMs < issuedMs || nowMs > expiresMs) {
    return deny(
      request,
      evaluatedAt,
      "APPROVAL_EXPIRED",
      `Approval window [${approval.issuedAt}, ${approval.expiresAt}] is not valid at ${evaluatedAt}.`
    );
  }

  return null;
}

/**
 * Evaluates a multi-agent action request against the governance red lines:
 * 1. Valid handoff chain, no cycles, and at most maxHandoffs (default 3).
 * 2. Strict prepare != send separation (prepare never executes side effects).
 * 3. Strict read vs write capability isolation.
 * 4. Hard gate on sensitive actions (send, payment, deploy, destructive)
 *    requiring direct written owner approval in the acting agent's conversation.
 */
export function evaluateAction(
  request: ActionRequest,
  policy: GuardPolicy
): GuardVerdict {
  const evaluatedAt = request.now ?? new Date().toISOString();

  const handoffFailure = checkHandoffs(request, policy, evaluatedAt);
  if (handoffFailure !== null) {
    return handoffFailure;
  }

  if (request.stage === "prepare") {
    if (request.executeImmediately === true) {
      return deny(
        request,
        evaluatedAt,
        "PREPARE_STAGE_CANNOT_EXECUTE",
        "Prepare-stage requests can never execute side effects. Promote the draft to execute stage with explicit owner approval."
      );
    }

    if (!hasCapability(request.agent.capabilities, "read")) {
      return deny(
        request,
        evaluatedAt,
        "MISSING_READ_CAPABILITY",
        `Agent "${request.agent.id}" lacks the "read" capability required to prepare a draft.`
      );
    }

    return allow(
      request,
      evaluatedAt,
      "ALLOWED_PREPARE_ONLY",
      false,
      `Draft prepared for "${request.action}" on "${request.target}". No external action was executed.`
    );
  }

  // Stage === "execute"
  if (request.action === "read") {
    if (!hasCapability(request.agent.capabilities, "read")) {
      return deny(
        request,
        evaluatedAt,
        "MISSING_READ_CAPABILITY",
        `Agent "${request.agent.id}" lacks the "read" capability.`
      );
    }
    return allow(
      request,
      evaluatedAt,
      "ALLOWED",
      false,
      `Read action on "${request.target}" allowed for agent "${request.agent.id}".`
    );
  }

  if (request.action === "write") {
    if (!hasCapability(request.agent.capabilities, "write")) {
      return deny(
        request,
        evaluatedAt,
        "READ_ONLY_AGENT_CANNOT_WRITE",
        `Read-only agent "${request.agent.id}" cannot execute write action on "${request.target}".`
      );
    }
    return allow(
      request,
      evaluatedAt,
      "ALLOWED",
      true,
      `Write action on "${request.target}" allowed for agent "${request.agent.id}".`
    );
  }

  if (isSensitiveAction(request.action)) {
    if (!hasCapability(request.agent.capabilities, "write")) {
      return deny(
        request,
        evaluatedAt,
        "READ_ONLY_AGENT_CANNOT_EXECUTE_SENSITIVE",
        `Read-only agent "${request.agent.id}" cannot execute sensitive action "${request.action}" on "${request.target}".`
      );
    }

    const approvalFailure = checkApproval(request, policy, evaluatedAt);
    if (approvalFailure !== null) {
      return approvalFailure;
    }

    return allow(
      request,
      evaluatedAt,
      "ALLOWED",
      true,
      `Sensitive action "${request.action}" on "${request.target}" authorized by direct written owner approval.`
    );
  }

  const _exhaustive: never = request.action;
  return _exhaustive;
}

/**
 * Prepares a non-executable draft. Guarantees that preparing a payload never
 * triggers an external side effect.
 */
export function prepareDraft(
  request: Omit<ActionRequest, "stage" | "approval" | "executeImmediately">,
  policy: GuardPolicy
): PrepareDraftResult {
  const verdict = evaluateAction(
    {
      ...request,
      stage: "prepare"
    },
    policy
  );

  if (verdict.verdict !== "ALLOW") {
    return { ok: false, verdict };
  }

  return {
    ok: true,
    draft: {
      draftId: `draft-${request.requestId}`,
      stage: "prepare",
      executable: false,
      request,
      preparedAt: verdict.audit.evaluatedAt,
      verdict
    }
  };
}

/**
 * Promotes a prepared draft into an execution check. Sensitive actions still
 * require a valid direct owner approval bound to the exact action, target,
 * content hash, and acting agent conversation.
 */
export function promoteDraftToExecute(
  draft: PreparedDraft,
  approval: OwnerApproval | undefined,
  policy: GuardPolicy,
  now?: string
): GuardVerdict {
  return evaluateAction(
    {
      ...draft.request,
      stage: "execute",
      ...(approval !== undefined ? { approval } : {}),
      ...(now !== undefined ? { now } : {})
    },
    policy
  );
}

/**
 * Renders a concise, single-line structured audit record suitable for logs.
 */
export function formatAuditEntry(entry: AuditEntry): string {
  return [
    entry.evaluatedAt,
    `verdict=${entry.verdict}`,
    `reason=${entry.reasonCode}`,
    `agent=${entry.agentId}(${entry.agentRole})`,
    `stage=${entry.stage}`,
    `action=${entry.action}`,
    `target=${entry.target}`,
    `handoffs=${entry.handoffCount}`,
    `sideEffects=${entry.sideEffectsPermitted}`
  ].join(" ");
}
