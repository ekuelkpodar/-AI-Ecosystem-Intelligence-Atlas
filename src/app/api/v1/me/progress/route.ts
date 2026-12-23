import { fail } from "@/lib/api";

// Accounts are not enabled in this build. Progress is stored only in the visitor's
// browser (guest mode) and can be exported/reset from /workspace. See docs/SECURITY_AND_PRIVACY.md.
const msg = "Account sync is not enabled in this deployment. Learning progress is kept locally in your browser (guest mode).";
export function GET() { return fail(501, "auth_not_enabled", msg); }
export function PUT() { return fail(501, "auth_not_enabled", msg); }
