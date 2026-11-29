"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent,
} from "react";
import Link from "next/link";
import { CircleAlert, Inbox, MessageCircle, Search } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/conversations/status-badge";
import { AiPausedBanner } from "@/components/dashboard/ai-paused-banner";
import { formatRelativeTime } from "@/lib/format";

type ConversationListItem = {
  id: string;
  status: string;
  createdAt: string;
  customer: { id: string; name: string; phone: string };
  lastMessage: { content: string; sender: string; createdAt: string } | null;
};

type Usage = {
  plan: string;
  planStatus: string;
  planInterval: string;
  aiRepliesUsed: number;
  /** Credit Economy: 1 credit = ₦1. */
  creditBalance: number;
  /** Credits one AI reply costs on this business's channel. */
  aiCreditCost: number;
};

const EMPTY_STATE_TEXT =
  "No conversations yet. When customers message your AI line on Telegram or Discord, they'll appear here.";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<
    ConversationListItem[] | null
  >(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [dismissedBanner, setDismissedBanner] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [openOnly, setOpenOnly] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [convsRes, usageRes] = await Promise.all([
          fetch("/api/conversations"),
          fetch("/api/billing/usage"),
        ]);

        if (!convsRes.ok) {
          throw new Error(`Request failed with status ${convsRes.status}`);
        }

        try {
          const convsData: { conversations: ConversationListItem[] } =
            await convsRes.json();
          if (!Array.isArray(convsData?.conversations)) {
            throw new Error("Unexpected conversations response");
          }
          if (active) setConversations(convsData.conversations);
        } catch (parseError) {
          console.error("[conversations] parse failed:", parseError);
          if (active) setHasLoadError(true);
        }

        if (usageRes.ok) {
          try {
            const usageData = await usageRes.json();
            if (active) setUsage(usageData);
          } catch (usageError) {
            // Usage is non-critical; keep the conversation list usable without it.
            console.error("[conversations] usage parse failed:", usageError);
          }
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Something went wrong");
        }
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  const loading = conversations === null && error === null && !hasLoadError;

  // Credit Economy: the AI pauses when the balance cannot cover one more reply
  // on this channel (5 credits on Telegram/Discord/Web Chat, 80 on WhatsApp).
  const showBanner =
    !dismissedBanner &&
    usage !== null &&
    usage.creditBalance < (usage.aiCreditCost ?? 5);

  const bannerReason = showBanner ? ("no_credits" as const) : null;

  async function handleDelete(id: string) {
    if (
      !window.confirm(
        "Delete this conversation? This cannot be undone.",
      )
    ) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/conversations/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Failed to delete conversation");
      }
      setConversations((prev) =>
        prev ? prev.filter((conversation) => conversation.id !== id) : prev,
      );
      toast.success("Conversation deleted");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete conversation",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const filtered = (conversations ?? []).filter((conversation) => {
    const matchesSearch = search
      ? `${conversation.customer.name} ${conversation.customer.phone}`
          .toLowerCase()
          .includes(search.toLowerCase())
      : true;
    const matchesOpen = openOnly ? conversation.status === "OPEN" : true;
    return matchesSearch && matchesOpen;
  });

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* Left list */}
        <section className="flex min-h-[560px] flex-col rounded-[20px] border border-card-border bg-card-surface shadow-card">
          <div className="border-b border-card-border p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="text-[16px] font-semibold tracking-tight text-main">
                  Inbox
                </h1>
                <p className="text-[11.5px] text-muted">Customer conversations</p>
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen((value) => !value)}
                aria-label="Search conversations"
                aria-pressed={searchOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-card-border text-muted transition-all duration-250 hover:bg-surface-muted hover:text-main active:scale-[0.94]"
              >
                <Search className="h-4 w-4" aria-hidden />
              </button>
            </div>
            {searchOpen && (
              <input
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or phone"
                className="mt-3 w-full rounded-xl border border-card-border bg-input px-3 py-2 text-[12.5px] text-main outline-none placeholder:text-hint focus:border-button-ink"
              />
            )}
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9a9a95]" aria-hidden />
                offline
              </span>
              <button
                type="button"
                onClick={() => setOpenOnly((value) => !value)}
                aria-pressed={openOnly}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-250 active:scale-[0.97] ${
                  openOnly
                    ? "bg-button-ink text-white"
                    : "bg-pill-active text-muted hover:text-main"
                }`}
              >
                Open
              </button>
            </div>
          </div>

          {showBanner && bannerReason && (
            <div className="px-3 pt-3">
              <AiPausedBanner
                reason={bannerReason}
                onDismiss={() => setDismissedBanner(true)}
              />
            </div>
          )}

          {hasLoadError && (
            <div className="m-3 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/5 p-3 text-[12px] text-warning">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>Some conversations couldn&apos;t be loaded. Refresh to try again.</p>
            </div>
          )}

          {error && (
            <div className="m-3 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 p-3 text-[12px] text-danger">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <div>
                <p className="font-medium">Could not load conversations</p>
                <p className="text-danger/80">{error}</p>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {loading && (
              <div>
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 border-b border-card-border px-4 py-4 last:border-b-0"
                  >
                    <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-surface-muted" />
                    <div className="flex-1 space-y-2 py-1">
                      <div className="h-3 w-32 animate-pulse rounded bg-surface-muted" />
                      <div className="h-3 w-full max-w-[160px] animate-pulse rounded bg-surface-muted" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {conversations && filtered.length === 0 && (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-6 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted">
                  <Inbox className="h-5 w-5" aria-hidden />
                </span>
                <p className="text-[13px] font-medium text-main">
                  No conversations here yet.
                </p>
                <p className="mt-1 max-w-[220px] text-[11.5px] text-muted">
                  {EMPTY_STATE_TEXT}
                </p>
              </div>
            )}

            {conversations && filtered.length > 0 && (
              <ul>
                {filtered.map((conversation) => (
                  <SwipeableRow
                    key={conversation.id}
                    conversation={conversation}
                    deleting={deletingId === conversation.id}
                    onDelete={handleDelete}
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-card-border px-4 py-3 text-[11.5px] text-muted">
            <span>Page 1 of 1</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled
                aria-label="Previous page"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-card-border text-hint disabled:opacity-50"
              >
                ‹
              </button>
              <button
                type="button"
                disabled
                aria-label="Next page"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-card-border text-hint disabled:opacity-50"
              >
                ›
              </button>
            </div>
          </div>
        </section>

        {/* Right thread panel */}
        <section className="hidden min-h-[560px] flex-col items-center justify-center rounded-[20px] border border-card-border bg-card-surface p-8 text-center shadow-card lg:flex">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#c7c7c7] text-white dark:bg-[#3a3a36]">
            <MessageCircle className="h-8 w-8" aria-hidden />
          </span>
          <p className="text-[14px] font-medium text-main">
            Choose a conversation to read and reply.
          </p>
          <p className="mt-1 max-w-[280px] text-[12px] text-muted">
            Threads stay in one place, with AI replies and human handoffs side by side.
          </p>
        </section>
      </div>
    </div>
  );
}

const SWIPE_WIDTH = 88;

function SwipeableRow({
  conversation,
  deleting,
  onDelete,
}: {
  conversation: ConversationListItem;
  deleting: boolean;
  onDelete: (id: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const offsetRef = useRef(0);
  const startX = useRef<number | null>(null);
  const startOffset = useRef(0);
  const moved = useRef(false);

  function setRowOffset(next: number) {
    offsetRef.current = next;
    setOffset(next);
  }

  function handleTouchStart(event: TouchEvent<HTMLAnchorElement>) {
    startX.current = event.touches[0].clientX;
    startOffset.current = offsetRef.current;
    moved.current = false;
    setDragging(true);
  }

  function handleTouchMove(event: TouchEvent<HTMLAnchorElement>) {
    if (startX.current === null) return;
    const delta = event.touches[0].clientX - startX.current;
    if (Math.abs(delta) > 8) moved.current = true;
    const next = Math.max(
      -SWIPE_WIDTH,
      Math.min(0, startOffset.current + delta),
    );
    setRowOffset(next);
  }

  function handleTouchEnd() {
    if (startX.current === null) return;
    startX.current = null;
    setDragging(false);
    setRowOffset(offsetRef.current < -SWIPE_WIDTH / 2 ? -SWIPE_WIDTH : 0);
  }

  function handleClick(event: ReactMouseEvent<HTMLAnchorElement>) {
    if (moved.current) {
      moved.current = false;
      event.preventDefault();
      return;
    }
    if (offsetRef.current !== 0) {
      event.preventDefault();
      setRowOffset(0);
    }
  }

  return (
    <li className="relative overflow-hidden border-b border-card-border last:border-b-0">
      <button
        type="button"
        onClick={() => onDelete(conversation.id)}
        disabled={deleting}
        aria-label={`Delete conversation with ${conversation.customer.name}`}
        className="absolute inset-y-0 right-0 flex w-[88px] items-center justify-center bg-red-600 text-sm font-semibold text-white transition-all duration-250 hover:bg-red-700 disabled:opacity-60"
      >
        {deleting ? "..." : "Delete"}
      </button>

      <Link
        href={`/conversations/${conversation.id}`}
        onClick={handleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          transform: `translateX(${offset}px)`,
          transition: dragging ? "none" : "transform 150ms",
        }}
        className="touch-pan-y-pinch-zoom relative z-10 flex items-start gap-3 bg-card-surface px-4 py-4 transition-all duration-250 hover:bg-surface-muted sm:px-6"
      >
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-sm font-semibold text-muted"
        >
          {initials(conversation.customer.name)}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-semibold text-main">
              {conversation.customer.name}
            </p>
            <span className="shrink-0 text-xs text-muted">
              {formatRelativeTime(
                conversation.lastMessage?.createdAt ??
                  conversation.createdAt,
              )}
            </span>
          </div>
          <p className="text-xs text-muted">
            {conversation.customer.phone}
          </p>
          <p className="mt-1 truncate text-sm text-muted">
            {conversation.lastMessage?.content ?? "No messages yet"}
          </p>
        </div>

        <div className="pt-0.5">
          <StatusBadge status={conversation.status} />
        </div>
      </Link>
    </li>
  );
}
