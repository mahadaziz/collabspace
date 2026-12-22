import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

type Context = { params: Promise<{ token: string }> };

// Relative, so it is right behind Caddy too, where req.url is the internal address.
function seeOther(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

export async function POST(_req: Request, { params }: Context) {
  const { token } = await params;
  const session = await auth();
  const link = await prisma.inviteLink.findUnique({ where: { token } });
  // The invite page explains a dead link and offers sign-in.
  if (!link || !session?.user?.id) return seeOther(`/join/${encodeURIComponent(token)}`);

  // Skipping duplicates leaves the role of someone who already has access alone.
  await prisma.documentCollaborator.createMany({
    data: [{ userId: session.user.id, documentId: link.documentId, role: 'editor' }],
    skipDuplicates: true,
  });
  return seeOther(`/doc/${link.documentId}`);
}
