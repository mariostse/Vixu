import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Refreshes Supabase auth cookies and enforces access rules for matched routes.
 * Admin routes (`/admin/*` except `/admin/login`) require a signed-in admin
 * (`profiles.is_admin` or `ADMIN_USER_IDS`); others are unchanged.
 */
export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
