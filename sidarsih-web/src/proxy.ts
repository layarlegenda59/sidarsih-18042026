import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  
  console.log(`[Proxy] Path: ${path}`);

  const isPublicPath = path === '/login' || path === '/api/auth/login' || path === '/api/auth/setup';

  // Exclude static files and Next.js internal paths
  if (path.startsWith('/_next') || path.startsWith('/static')) {
    return NextResponse.next();
  }

  const token = request.cookies.get('auth_token')?.value || '';
  console.log(`[Proxy] Token exists: ${!!token}`);

  // Redirect to login if not authenticated and not on a public path
  if (!isPublicPath && !token) {
    console.log(`[Proxy] Redirecting to /login from ${path}`);
    if (path.startsWith('/api')) {
      return NextResponse.json({ message: 'Unauthorized', status: 401 }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Redirect to dashboard if authenticated and trying to access login
  if (isPublicPath && token && (path === '/login' || path === '/api/auth/login')) {
    console.log(`[Proxy] Authenticated user at login path, redirecting to /`);
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
