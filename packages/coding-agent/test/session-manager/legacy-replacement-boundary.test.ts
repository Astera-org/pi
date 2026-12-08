/**
 * Resume outcome for session files that carry a legacy replacement boundary.
 *
 * Fork releases v0.85.1 through v1.0.0 wrote `type: "transcript"` entries from
 * `pi.replaceTranscript()`: context construction stopped at the newest such entry and used
 * its `messages` instead of everything before it. That API is gone, so nothing writes these
 * entries any more, but a session file from one of those releases can still be resumed.
 * These tests pin that resuming one keeps the context it had before, rather than putting the
 * replaced history back in front of the model.
 */

import type { AgentMessage } from "@earendil-works/pi-agent-core";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prepareCompaction } from "../../src/core/compaction/index.ts";
import {
	buildContextEntries,
	buildSessionContext,
	type SessionEntry,
	SessionManager,
	type SessionMessageEntry,
	type TranscriptEntry,
} from "../../src/core/session-manager.ts";

function msg(id: string, parentId: string | null, text: string): SessionMessageEntry {
	return {
		type: "message",
		id,
		parentId,
		timestamp: "2025-01-01T00:00:00Z",
		message: { role: "user", content: text, timestamp: 1 },
	};
}

function replacement(id: string, parentId: string, text: string): TranscriptEntry {
	const messages: AgentMessage[] = [{ role: "user", content: text, timestamp: 2 }];
	return { type: "transcript", id, parentId, timestamp: "2025-01-01T00:00:00Z", messages };
}

/** Writing the entries to a session file and reopening it is what resuming a session does. */
let tempDir: string;
let fileCount = 0;

beforeEach(() => {
	tempDir = mkdtempSync(join(tmpdir(), "pi-legacy-session-"));
});

afterEach(() => {
	rmSync(tempDir, { recursive: true, force: true });
});

function resume(entries: SessionEntry[]): SessionEntry[] {
	const file = join(tempDir, `session-${fileCount++}.jsonl`);
	const header = { type: "session", version: 3, id: "session", timestamp: "2025-01-01T00:00:00Z", cwd: "/project" };
	writeFileSync(file, [header, ...entries].map((entry) => JSON.stringify(entry)).join("\n"));
	return SessionManager.open(file, tempDir).getEntries();
}

describe("resuming a session with a legacy replacement boundary", () => {
	it("sends the replacement and what follows, not the history before it", () => {
		const entries = resume([
			msg("1", null, "before the boundary"),
			msg("2", "1", "more history the extension excluded"),
			replacement("3", "2", "the replacement"),
			msg("4", "3", "after the boundary"),
		]);

		const context = buildSessionContext(entries, "4");

		expect(context.messages).toEqual([
			{ role: "user", content: "the replacement", timestamp: 2 },
			{ role: "user", content: "after the boundary", timestamp: 1 },
		]);
	});

	it("keeps the replaced history in the session, out of context", () => {
		const entries = resume([
			msg("1", null, "before the boundary"),
			replacement("2", "1", "the replacement"),
			msg("3", "2", "after the boundary"),
		]);

		// History stays for the tree, forking and the transcript view...
		expect(entries).toHaveLength(3);
		// ...while context construction heads at the boundary.
		expect(buildContextEntries(entries, "3").map((entry) => entry.id)).toEqual(["2", "3"]);
	});

	it("honours the newest replacement only", () => {
		const entries = resume([
			msg("1", null, "first"),
			replacement("2", "1", "state v1"),
			msg("3", "2", "middle"),
			replacement("4", "3", "state v2"),
			msg("5", "4", "latest"),
		]);

		const context = buildSessionContext(entries, "5");

		expect(context.messages).toEqual([
			{ role: "user", content: "state v2", timestamp: 2 },
			{ role: "user", content: "latest", timestamp: 1 },
		]);
	});

	it("survives a round trip through session serialization", () => {
		const entries = resume([msg("1", null, "before"), replacement("2", "1", "the replacement")]);

		const reloaded = JSON.parse(JSON.stringify(entries)) as SessionEntry[];

		expect(buildSessionContext(reloaded, "2").messages).toEqual([
			{ role: "user", content: "the replacement", timestamp: 2 },
		]);
	});

	it("does not prepare a compaction when the branch ends at a replacement", () => {
		const entries = resume([msg("1", null, "before"), replacement("2", "1", "the replacement")]);

		expect(prepareCompaction(entries, { enabled: true, reserveTokens: 1000, keepRecentTokens: 1 })).toBeUndefined();
	});

	it("summarizes only what the replacement left in context", () => {
		const entries = resume([
			msg("1", null, "BEFORE-BOUNDARY"),
			replacement("2", "1", "the replacement"),
			msg("3", "2", "AFTER-BOUNDARY"),
		]);

		const preparation = prepareCompaction(entries, { enabled: true, reserveTokens: 1000, keepRecentTokens: 1 });

		expect(preparation).toBeDefined();
		const summarized = [...preparation!.messagesToSummarize, ...preparation!.turnPrefixMessages];

		// The boundary keeps everything before it out of the summarization input, and the
		// replacement is what gets summarized once it is old enough.
		expect(JSON.stringify(summarized)).not.toContain("BEFORE-BOUNDARY");
		expect(summarized).toContainEqual({ role: "user", content: "the replacement", timestamp: 2 });
	});
});
