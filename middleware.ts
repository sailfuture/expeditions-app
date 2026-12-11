import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"

// Routes that don't require authentication
// /api/xano checks the staff session itself: the public pages call it too.
// Browsers fetch the web app manifest without cookies, so it must be public too.
// The old /apply and /intake forms are gone: next.config.mjs forwards those two addresses to the
// expeditions site before a request gets here.
const publicRoutes = ["/login", "/public", "/api/auth", "/api/xano", "/tv", "/manifest.webmanifest"]

export default auth((req) => {
  const { pathname } = req.nextUrl

  // Check if the route is public
  const isPublicRoute = publicRoutes.some(route =>
    pathname.startsWith(route) || pathname === route
  )

  // Allow public routes
  if (isPublicRoute) {
    return NextResponse.next()
  }

  // Check if user is authenticated
  if (!req.auth) {
    // Redirect to login page
    const loginUrl = new URL("/login", req.url)
    return NextResponse.redirect(loginUrl)
  }

  // User is authenticated, allow access
  return NextResponse.next()
})

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder assets
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
