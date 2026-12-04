// MH_MOCK_RUNTIME
// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The marker every entry to the mock runtime carries as a property of the object it returns, so
// minification can't remove it. Build-output checks search for it: public pages must never load
// it, the dev pages and the on-demand enquiry chunk always do (C-37, C-57).

export const MH_MOCK_RUNTIME = "MH_MOCK_RUNTIME";
