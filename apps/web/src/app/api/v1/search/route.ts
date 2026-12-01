import { apiHandler } from '@/lib/api-auth';
import { search } from '@/server/services/workspace';

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q') ?? '';
  return apiHandler(request, ({ actor }) => search(actor, { q }));
}
