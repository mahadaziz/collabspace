import { notFoundResponse, ownsDocument, sharingResponse } from '@/lib/sharing';

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  const { id } = await params;
  if (!(await ownsDocument(id))) return notFoundResponse();
  return sharingResponse(id);
}
