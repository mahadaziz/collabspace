import { prisma } from '@/lib/prisma';
import { newInviteToken, notFoundResponse, ownsDocument, sharingResponse } from '@/lib/sharing';

type Context = { params: Promise<{ id: string; userId: string }> };

export async function DELETE(_req: Request, { params }: Context) {
  const { id, userId } = await params;
  if (!(await ownsDocument(id))) return notFoundResponse();

  // Replace the link as well, or the person could rejoin with the one they have.
  await prisma.$transaction([
    prisma.documentCollaborator.deleteMany({
      where: { documentId: id, userId, role: { not: 'owner' } },
    }),
    prisma.inviteLink.updateMany({
      where: { documentId: id },
      data: { token: newInviteToken() },
    }),
  ]);
  return sharingResponse(id);
}
