export const DEFAULT_MAX_HANDOFFS = 3 as const;

export const SENSITIVE_ACTION_KINDS = [
  "send",
  "payment",
  "deploy",
  "destructive"
] as const;

export type SensitiveActionKind = (typeof SENSITIVE_ACTION_KINDS)[number];
export type Capability = "read" | "write";
export type ActionKind = Capability | SensitiveActionKind;
export type ExecutionStage = "prepare" | "execute";

export type ApprovalSource =
  | "owner_direct"
  | "agent_relayed"
  | "reaction"
  | "voice";

export interface AgentProfile {
  readonly id: string;
  readonly role: string;
  readonly capabilities: readonly Capability[];
}

export interface HandoffChain {
  readonly taskId: string;
  /**
   * Ordered sequence of agent IDs that have owned the task, ending with the
   * current acting agent. A chain of length N represents (N - 1) handoffs.
   */
  readonly chain: readonly string[];
}

export interface OwnerApproval {
  readonly source: ApprovalSource;
  readonly approvedBy: string;
  readonly action: ActionKind;
  readonly target: string;
  readonly conversationAgentId: string;
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly contentHash?: string;
}

export interface ActionRequest {
  readonly requestId: string;
  readonly agent: AgentProfile;
  readonly stage: ExecutionStage;
  readonly action: ActionKind;
  readonly target: string;
  readonly contentHash?: string;
  readonly handoffs: HandoffChain;
  readonly approval?: OwnerApproval;
  /**
   * Guard against callers attempting to trigger side effects through a
   * prepare-stage request. Always denied when true with stage === "prepare".
   */
  readonly executeImmediately?: boolean;
  /**
   * Optional ISO-8601 timestamp used for deterministic expiry evaluation.
   * Defaults to the current system clock when omitted.
   */
  readonly now?: string;
}

export interface GuardPolicy {
  readonly ownerId: string;
  readonly maxHandoffs?: number;
  readonly requireConversationMatch?: boolean;
}

export type AllowReasonCode = "ALLOWED" | "ALLOWED_PREPARE_ONLY";

export type ApprovalReasonCode = "MISSING_OWNER_APPROVAL";

export type DenyReasonCode =
  | "INVALID_HANDOFF_CHAIN"
  | "HANDOFF_LOOP_DETECTED"
  | "HANDOFF_LIMIT_EXCEEDED"
  | "MISSING_READ_CAPABILITY"
  | "READ_ONLY_AGENT_CANNOT_WRITE"
  | "READ_ONLY_AGENT_CANNOT_EXECUTE_SENSITIVE"
  | "PREPARE_STAGE_CANNOT_EXECUTE"
  | "RELAYED_APPROVAL_REJECTED"
  | "NON_WRITTEN_APPROVAL_REJECTED"
  | "APPROVAL_OWNER_MISMATCH"
  | "APPROVAL_CONVERSATION_MISMATCH"
  | "APPROVAL_SCOPE_MISMATCH"
  | "APPROVAL_CONTENT_MISMATCH"
  | "APPROVAL_INVALID_TIMESTAMP"
  | "APPROVAL_EXPIRED";

export type ReasonCode = AllowReasonCode | ApprovalReasonCode | DenyReasonCode;

export interface AuditEntry {
  readonly requestId: string;
  readonly taskId: string;
  readonly agentId: string;
  readonly agentRole: string;
  readonly stage: ExecutionStage;
  readonly action: ActionKind;
  readonly target: string;
  readonly handoffCount: number;
  readonly verdict: "ALLOW" | "DENY" | "REQUIRE_OWNER_APPROVAL";
  readonly reasonCode: ReasonCode;
  readonly sideEffectsPermitted: boolean;
  readonly evaluatedAt: string;
}

export type GuardVerdict =
  | {
      readonly verdict: "ALLOW";
      readonly reasonCode: AllowReasonCode;
      readonly sideEffectsPermitted: boolean;
      readonly message: string;
      readonly audit: AuditEntry;
    }
  | {
      readonly verdict: "REQUIRE_OWNER_APPROVAL";
      readonly reasonCode: ApprovalReasonCode;
      readonly sideEffectsPermitted: false;
      readonly message: string;
      readonly audit: AuditEntry;
    }
  | {
      readonly verdict: "DENY";
      readonly reasonCode: DenyReasonCode;
      readonly sideEffectsPermitted: false;
      readonly message: string;
      readonly audit: AuditEntry;
    };

export interface PreparedDraft {
  readonly draftId: string;
  readonly stage: "prepare";
  readonly executable: false;
  readonly request: Omit<ActionRequest, "stage" | "approval" | "executeImmediately">;
  readonly preparedAt: string;
  readonly verdict: Extract<GuardVerdict, { readonly verdict: "ALLOW" }>;
}

export type PrepareDraftResult =
  | { readonly ok: true; readonly draft: PreparedDraft }
  | {
      readonly ok: false;
      readonly verdict: Extract<
        GuardVerdict,
        { readonly verdict: "DENY" | "REQUIRE_OWNER_APPROVAL" }
      >;
    };
