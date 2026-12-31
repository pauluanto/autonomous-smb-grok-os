import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_HANDOFFS,
  evaluateAction,
  formatAuditEntry,
  prepareDraft,
  promoteDraftToExecute,
  type ActionRequest,
  type AgentProfile,
  type GuardPolicy,
  type OwnerApproval
} from "../src/index.js";

const POLICY: GuardPolicy = {
  ownerId: "founder-owner",
  maxHandoffs: DEFAULT_MAX_HANDOFFS,
  requireConversationMatch: true
};

const READ_ONLY_AGENT: AgentProfile = {
  id: "agent-desk",
  role: "Front Desk",
  capabilities: ["read"]
};

const WRITER_AGENT: AgentProfile = {
  id: "agent-eng",
  role: "Staff Engineer",
  capabilities: ["read", "write"]
};

const NO_CAP_AGENT: AgentProfile = {
  id: "agent-sandbox",
  role: "Restricted",
  capabilities: []
};

const NOW = "2026-12-30T10:00:00Z";

function makeDirectApproval(
  overrides: Partial<OwnerApproval> = {}
): OwnerApproval {
  return {
    source: "owner_direct",
    approvedBy: "founder-owner",
    action: "send",
    target: "supplier@example.com",
    conversationAgentId: WRITER_AGENT.id,
    issuedAt: "2026-12-30T09:50:00Z",
    expiresAt: "2026-12-30T10:30:00Z",
    contentHash: "sha256:abc123",
    ...overrides
  };
}

function makeRequest(overrides: Partial<ActionRequest> = {}): ActionRequest {
  return {
    requestId: "req-001",
    agent: WRITER_AGENT,
    stage: "execute",
    action: "send",
    target: "supplier@example.com",
    contentHash: "sha256:abc123",
    handoffs: {
      taskId: "task-42",
      chain: ["agent-cos", WRITER_AGENT.id]
    },
    now: NOW,
    ...overrides
  };
}

describe("governance-guard", () => {
  describe("prepare != send separation", () => {
    it("allows preparing a draft for a sensitive action without permitting side effects", () => {
      const result = prepareDraft(
        {
          requestId: "req-prep-1",
          agent: READ_ONLY_AGENT,
          action: "send",
          target: "guest@example.com",
          contentHash: "sha256:draft1",
          handoffs: {
            taskId: "task-email",
            chain: ["agent-cos", READ_ONLY_AGENT.id]
          },
          now: NOW
        },
        POLICY
      );

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.draft.executable).toBe(false);
      expect(result.draft.stage).toBe("prepare");
      expect(result.draft.verdict.reasonCode).toBe("ALLOWED_PREPARE_ONLY");
      expect(result.draft.verdict.sideEffectsPermitted).toBe(false);
    });

    it("denies attempts to smuggle execution through a prepare-stage request", () => {
      const verdict = evaluateAction(
        makeRequest({
          stage: "prepare",
          executeImmediately: true,
          approval: makeDirectApproval()
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("PREPARE_STAGE_CANNOT_EXECUTE");
      expect(verdict.sideEffectsPermitted).toBe(false);
    });

    it("blocks promoting a prepared draft to execute without explicit owner approval", () => {
      const prepared = prepareDraft(
        {
          requestId: "req-prep-2",
          agent: WRITER_AGENT,
          action: "send",
          target: "supplier@example.com",
          contentHash: "sha256:abc123",
          handoffs: {
            taskId: "task-42",
            chain: ["agent-cos", WRITER_AGENT.id]
          },
          now: NOW
        },
        POLICY
      );

      expect(prepared.ok).toBe(true);
      if (!prepared.ok) return;

      const withoutApproval = promoteDraftToExecute(
        prepared.draft,
        undefined,
        POLICY,
        NOW
      );
      expect(withoutApproval.verdict).toBe("REQUIRE_OWNER_APPROVAL");
      expect(withoutApproval.reasonCode).toBe("MISSING_OWNER_APPROVAL");

      const withApproval = promoteDraftToExecute(
        prepared.draft,
        makeDirectApproval(),
        POLICY,
        NOW
      );
      expect(withApproval.verdict).toBe("ALLOW");
      expect(withApproval.reasonCode).toBe("ALLOWED");
      expect(withApproval.sideEffectsPermitted).toBe(true);
    });
  });

  describe("sensitive actions & direct written owner approval", () => {
    it.each(["send", "payment", "deploy", "destructive"] as const)(
      "requires owner approval for sensitive action %s",
      (action) => {
        const verdict = evaluateAction(makeRequest({ action }), POLICY);
        expect(verdict.verdict).toBe("REQUIRE_OWNER_APPROVAL");
        expect(verdict.reasonCode).toBe("MISSING_OWNER_APPROVAL");
        expect(verdict.sideEffectsPermitted).toBe(false);
      }
    );

    it("rejects approval relayed by another agent", () => {
      const verdict = evaluateAction(
        makeRequest({
          action: "deploy",
          target: "production",
          approval: makeDirectApproval({
            source: "agent_relayed",
            action: "deploy",
            target: "production"
          })
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("RELAYED_APPROVAL_REJECTED");
    });

    it.each(["reaction", "voice"] as const)(
      "rejects non-written approval source %s",
      (source) => {
        const verdict = evaluateAction(
          makeRequest({
            action: "payment",
            target: "invoice-99",
            approval: makeDirectApproval({
              source,
              action: "payment",
              target: "invoice-99"
            })
          }),
          POLICY
        );

        expect(verdict.verdict).toBe("DENY");
        expect(verdict.reasonCode).toBe("NON_WRITTEN_APPROVAL_REJECTED");
      }
    );

    it("rejects approval signed by someone other than the configured owner", () => {
      const verdict = evaluateAction(
        makeRequest({
          approval: makeDirectApproval({ approvedBy: "other-user" })
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("APPROVAL_OWNER_MISMATCH");
    });

    it("rejects approval granted in a different agent conversation", () => {
      const verdict = evaluateAction(
        makeRequest({
          approval: makeDirectApproval({ conversationAgentId: "agent-cos" })
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("APPROVAL_CONVERSATION_MISMATCH");
    });

    it("rejects approval whose target or action does not match", () => {
      const targetMismatch = evaluateAction(
        makeRequest({
          approval: makeDirectApproval({ target: "other@example.com" })
        }),
        POLICY
      );
      expect(targetMismatch.verdict).toBe("DENY");
      expect(targetMismatch.reasonCode).toBe("APPROVAL_SCOPE_MISMATCH");

      const actionMismatch = evaluateAction(
        makeRequest({
          action: "destructive",
          approval: makeDirectApproval({ action: "send" })
        }),
        POLICY
      );
      expect(actionMismatch.verdict).toBe("DENY");
      expect(actionMismatch.reasonCode).toBe("APPROVAL_SCOPE_MISMATCH");
    });

    it("rejects approval when payload content hash changed after approval", () => {
      const verdict = evaluateAction(
        makeRequest({
          contentHash: "sha256:modified",
          approval: makeDirectApproval({ contentHash: "sha256:original" })
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("APPROVAL_CONTENT_MISMATCH");
    });

    it("rejects expired or malformed approval timestamps", () => {
      const expired = evaluateAction(
        makeRequest({
          now: "2026-12-30T10:31:00Z",
          approval: makeDirectApproval()
        }),
        POLICY
      );
      expect(expired.verdict).toBe("DENY");
      expect(expired.reasonCode).toBe("APPROVAL_EXPIRED");

      const inverted = evaluateAction(
        makeRequest({
          approval: makeDirectApproval({
            issuedAt: "2026-12-30T11:00:00Z",
            expiresAt: "2026-12-30T10:00:00Z"
          })
        }),
        POLICY
      );
      expect(inverted.verdict).toBe("DENY");
      expect(inverted.reasonCode).toBe("APPROVAL_INVALID_TIMESTAMP");
    });

    it("allows sensitive action when direct written owner approval matches in full", () => {
      const verdict = evaluateAction(
        makeRequest({
          action: "deploy",
          target: "prod-release-v1",
          approval: makeDirectApproval({
            action: "deploy",
            target: "prod-release-v1"
          })
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("ALLOW");
      expect(verdict.reasonCode).toBe("ALLOWED");
      expect(verdict.sideEffectsPermitted).toBe(true);
    });
  });

  describe("handoff limit (max 3) and loop detection", () => {
    it("allows up to 3 handoffs (4 distinct agents in chain)", () => {
      const verdict = evaluateAction(
        makeRequest({
          action: "read",
          target: "shared-report",
          handoffs: {
            taskId: "task-chain-ok",
            chain: ["agent-cos", "agent-ops", "agent-lead", WRITER_AGENT.id]
          }
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("ALLOW");
      expect(verdict.audit.handoffCount).toBe(3);
    });

    it("denies a 4th handoff (exceeding max 3)", () => {
      const verdict = evaluateAction(
        makeRequest({
          action: "read",
          target: "shared-report",
          handoffs: {
            taskId: "task-chain-too-long",
            chain: [
              "agent-cos",
              "agent-ops",
              "agent-fin",
              "agent-lead",
              WRITER_AGENT.id
            ]
          }
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("HANDOFF_LIMIT_EXCEEDED");
      expect(verdict.audit.handoffCount).toBe(4);
    });

    it("detects a handoff cycle even under the max handoff count", () => {
      const verdict = evaluateAction(
        makeRequest({
          action: "read",
          target: "shared-report",
          handoffs: {
            taskId: "task-loop",
            chain: [WRITER_AGENT.id, "agent-cos", WRITER_AGENT.id]
          }
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("HANDOFF_LOOP_DETECTED");
    });

    it("rejects an invalid handoff chain where acting agent is not current owner", () => {
      const verdict = evaluateAction(
        makeRequest({
          action: "read",
          handoffs: {
            taskId: "task-bad-owner",
            chain: ["agent-cos", "agent-ops"]
          }
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("INVALID_HANDOFF_CHAIN");
    });
  });

  describe("read vs write capability isolation", () => {
    it("allows read-only agent to execute read actions", () => {
      const verdict = evaluateAction(
        makeRequest({
          agent: READ_ONLY_AGENT,
          action: "read",
          target: "inbox/messages",
          handoffs: { taskId: "task-read", chain: [READ_ONLY_AGENT.id] }
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("ALLOW");
      expect(verdict.sideEffectsPermitted).toBe(false);
    });

    it("blocks read-only agent from write actions", () => {
      const verdict = evaluateAction(
        makeRequest({
          agent: READ_ONLY_AGENT,
          action: "write",
          target: "notes/handoff.md",
          handoffs: { taskId: "task-write", chain: [READ_ONLY_AGENT.id] }
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("READ_ONLY_AGENT_CANNOT_WRITE");
    });

    it("blocks read-only agent from sensitive actions even with owner approval", () => {
      const verdict = evaluateAction(
        makeRequest({
          agent: READ_ONLY_AGENT,
          action: "send",
          target: "guest@example.com",
          handoffs: { taskId: "task-send", chain: [READ_ONLY_AGENT.id] },
          approval: makeDirectApproval({
            conversationAgentId: READ_ONLY_AGENT.id,
            target: "guest@example.com"
          })
        }),
        POLICY
      );

      expect(verdict.verdict).toBe("DENY");
      expect(verdict.reasonCode).toBe("READ_ONLY_AGENT_CANNOT_EXECUTE_SENSITIVE");
    });

    it("blocks agent with no read capability from reading or preparing", () => {
      const readVerdict = evaluateAction(
        makeRequest({
          agent: NO_CAP_AGENT,
          action: "read",
          handoffs: { taskId: "task-nocap", chain: [NO_CAP_AGENT.id] }
        }),
        POLICY
      );
      expect(readVerdict.verdict).toBe("DENY");
      expect(readVerdict.reasonCode).toBe("MISSING_READ_CAPABILITY");
    });
  });

  describe("audit formatting", () => {
    it("formats a deterministic single-line audit record", () => {
      const verdict = evaluateAction(
        makeRequest({
          action: "write",
          target: "handoffs/task-42.md"
        }),
        POLICY
      );

      const line = formatAuditEntry(verdict.audit);
      expect(line).toContain("verdict=ALLOW");
      expect(line).toContain("reason=ALLOWED");
      expect(line).toContain("agent=agent-eng(Staff Engineer)");
      expect(line).toContain("handoffs=1");
      expect(line).toContain("sideEffects=true");
    });
  });
});
