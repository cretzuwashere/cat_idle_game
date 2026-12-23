# CONTRACTS (2026-12-23)
Code contracts: src/engine/types.ts, src/engine/meta-types.ts, src/content/schema.ts. Structure, API, save format and FILE OWNERSHIP: design/ARCHITECTURE.md (section 18 = who owns what).

## Rules for every worker
1. Read ai-memory/INDEX.md, STATUS.md, DECISIONS.md, this file, design/ARCHITECTURE.md, then the GDD/ECONOMY sections of your package.
2. Edit only the files your package owns. Need something elsewhere? Code against it, and ask for it in your report (name, type, reason). Adding optional fields to a contract you own is fine; renaming/removing/changing meaning goes through the orchestrator.
3. Several workers share this working tree at once. An error in somebody else's file is not yours: run focused tests for your files, and report, do not fix.
4. Never commit, push, stash, reset, checkout or reinstall dependencies. No new dependencies without asking. No long-running dev servers left behind; use a free port other than 5173 for temporary ones and stop only your own.
5. Tests are never weakened or deleted to pass. Fix the cause, or report it.
6. No secrets, personal data or absolute user paths in any file (public repo). Player-facing text is English and lives in src/text.
7. Before finishing: write ai-memory/reports/<package>.md (what was built, decisions, dead ends, commands, open questions; dated; unverified marked) and return a report under 300 words with real test output.
