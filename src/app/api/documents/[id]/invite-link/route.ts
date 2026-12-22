import { prisma } from '@/lib/prisma';
import { newInviteToken, notFoundResponse, ownsDocument, sharingResponse } from '@/lib/sharing';

type Context = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Context) {
  const { id } = await params;
  if (!(await ownsDocument(id))) return notFoundResponse();

  // Keeps the current link if it is already on, so links already sent still work.
  await prisma.inviteLink.upsert({
    where: { documentId: id },
    create: { documentId: id, token: newInviteToken() },
    update: {},
  });
  return sharingResponse(id);
}

export async function DELETE(_req: Request, { params }: Context) {
  const { id } = await params;
  if (!(await ownsDocument(id))) return notFoundResponse();

  await prisma.inviteLink.deleteMany({ where: { documentId: id } });
  return sharingResponse(id);
}
