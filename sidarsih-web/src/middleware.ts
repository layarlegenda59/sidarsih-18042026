import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  
  const isPublicPath = path === '/login' || path === '/api/auth/login' || path === '/api/auth/setup';

  // Exclude static files and Next.js internal paths from middleware runs entirely but just in case
  if (path.startsWith('/_next') || path.startsWith('/static')) {
    return NextResponse.next();
  }

  const token = request.cookies.get('auth_token')?.value || '';

  // Redirect to login if not authenticated and not on a public path
  if (!isPublicPath && !token) {
    if (path.startsWith('/api')) {
      return NextResponse.json({ message: 'Unauthorized', status: 401 }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.nextUrl));
  }

  // Redirect to dashboard if authenticated and trying to access login
  if (isPublicPath && token && path === '/login') {
    return NextResponse.redirect(new URL('/', request.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
