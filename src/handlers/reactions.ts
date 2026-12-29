import { db, id } from "../db.ts";
import type { ApiResponse, CreateReactionInput } from "../types.ts";

const assertSafeHttpUrl = (rawUrl: string): string => {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw {
      status: 400,
      error: "Invalid URL",
      code: "INVALID_INPUT",
    };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw {
      status: 400,
      error: "Invalid URL: only http and https URLs are allowed",
      code: "INVALID_INPUT",
    };
  }
  return rawUrl;
};

const getOrCreateItem = async (
  url: string,
  title?: string,
): Promise<string> => {
  const safeUrl = assertSafeHttpUrl(url);
  const { items } = await db.query({
    items: { $: { where: { url: safeUrl } } },
  });
  if (items[0]) return items[0].id;
  const itemId = id();
  await db.transact([
    db.tx.items[itemId]!.update({
      url: safeUrl,
      title: title ?? "",
      createdAt: Date.now(),
    }),
  ]);
  return itemId;
};

const createReaction = async (
  req: Request,
  _params: Record<string, string>,
  userId: string,
): Promise<Response> => {
  const input = (await req.json()) as CreateReactionInput;
  const itemId = await getOrCreateItem(input.url, input.title);

  // Remove existing reaction from this user on this item
  const { reactions: existing } = await db.query({
    reactions: {
      $: { where: { "user.id": userId, "item.id": itemId } },
    },
  });
  const deleteTxs = existing.map((r: any) => db.tx.reactions[r.id]!.delete());

  const reactionId = id();
  await db.transact([
    ...deleteTxs,
    db.tx.reactions[reactionId]!.update({
      type: input.type,
      createdAt: Date.now(),
    }),
    db.tx.reactions[reactionId]!.link({ user: userId, item: itemId }),
  ]);

  return Response.json(
    {
      data: { id: reactionId, type: input.type, url: input.url },
    } satisfies ApiResponse<unknown>,
    { status: 201 },
  );
};

const listReactions = async (
  _req: Request,
  _params: Record<string, string>,
  userId: string,
): Promise<Response> => {
  const { reactions } = await db.query({
    reactions: {
      $: { where: { "user.id": userId }, order: { createdAt: "desc" } },
      item: {},
    },
  });
  return Response.json(
    {
      data: reactions.map((r: any) => ({
        id: r.id,
        type: r.type,
        url: r.item?.url ?? "",
        title: r.item?.title ?? "",
        createdAt: r.createdAt,
      })),
    } satisfies ApiResponse<unknown>,
  );
};

const deleteReaction = async (
  _req: Request,
  params: Record<string, string>,
  userId: string,
): Promise<Response> => {
  const { reactions } = await db.query({
    reactions: {
      $: { where: { id: params.reactionId!, "user.id": userId } },
    },
  });
  if (!reactions[0]) {
    return Response.json(
      { error: "Reaction not found", code: "NOT_FOUND" },
      { status: 404 },
    );
  }
  await db.transact([db.tx.reactions[reactions[0].id]!.delete()]);
  return new Response(null, { status: 204 });
};

export { createReaction, deleteReaction, getOrCreateItem, listReactions };
