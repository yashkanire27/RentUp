'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { io, type Socket } from 'socket.io-client';
import { Flag, MessageCircle, Send, ShieldAlert, UserX } from 'lucide-react';
import { DashboardNav } from '@/components/dashboard/dashboard-nav';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ApiError, apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface Conversation {
  id: string;
  listingId: string;
  renterId: string;
  ownerId: string;
  isBlocked: boolean;
  lastMessageAt: string | null;
  listing: { id: string; title: string; city: string };
  messages: Array<{ body: string; createdAt: string }>;
}

interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  moderationAction: 'ALLOW' | 'FLAG_FOR_REVIEW' | 'BLOCK_AND_LOG';
  isRedacted: boolean;
  createdAt: string;
}

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000';

function MessagesContent() {
  const searchParams = useSearchParams();
  const initialConvId = searchParams.get('conversationId') ?? '';

  const [myUserId, setMyUserId] = React.useState<string | null>(null);
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [activeId, setActiveId] = React.useState<string>(initialConvId);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [draft, setDraft] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const socketRef = React.useRef<Socket | null>(null);

  const loadConversations = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [me, list] = await Promise.all([
        apiRequest<{ id: string }>('/auth/me').then((d) => ({ id: (d as unknown as { user?: { id: string } }).user?.id ?? d.id })),
        apiRequest<{ conversations: Conversation[] }>('/chat/conversations'),
      ]);
      setMyUserId(me.id);
      const convs = list.conversations ?? [];
      setConversations(convs);
      setActiveId((prev) => prev || initialConvId || convs[0]?.id || '');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Sign in with a running API & PostgreSQL database to use in-app messaging.'
      );
    } finally {
      setLoading(false);
    }
  }, [initialConvId]);

  React.useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const loadMessages = React.useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    try {
      const data = await apiRequest<{ messages: ChatMessage[] }>(
        `/chat/conversations/${conversationId}/messages`
      );
      setMessages(data.messages ?? []);
      void apiRequest(`/chat/conversations/${conversationId}/read`, {
        method: 'POST',
        body: '{}',
      }).catch(() => undefined);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load messages.');
    }
  }, []);

  React.useEffect(() => {
    if (!activeId) return;
    void loadMessages(activeId);

    const socket = io(`${WS_BASE}/chat`, { withCredentials: true, autoConnect: true });
    socketRef.current = socket;
    socket.emit('conversation:join', { conversationId: activeId });

    const onIncoming = (msg: ChatMessage) => {
      if (msg.conversationId !== activeId) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    };

    socket.on('message:new', onIncoming);
    socket.on('message:flagged', onIncoming);

    return () => {
      socket.off('message:new', onIncoming);
      socket.off('message:flagged', onIncoming);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [activeId, loadMessages]);

  async function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ message: ChatMessage; moderationNotice: string | null }>(
        `/chat/conversations/${activeId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ body: draft.trim() }),
        }
      );
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setDraft('');
      if (res.moderationNotice) {
        setNotice(res.moderationNotice);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to send message.'
      );
    } finally {
      setSending(false);
    }
  }

  async function handleReport(messageId: string) {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/chat/messages/${messageId}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Suspicious or off-platform contact attempt.' }),
      });
      setNotice('Message reported to moderation staff for review.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not report message.');
    }
  }

  async function handleBlockOtherUser() {
    const conv = conversations.find((c) => c.id === activeId);
    if (!conv || !myUserId) return;
    const otherId = conv.ownerId === myUserId ? conv.renterId : conv.ownerId;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/users/${otherId}/block`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Blocked from in-app chat' }),
      });
      setNotice('User blocked. Future messages from this account are restricted.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not block user.');
    }
  }

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="container-app py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">In-App Messages</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Communicate safely without sharing phone numbers, emails, UPI IDs, or external payment
            links.
          </p>
        </div>
        <Badge variant="brand">Ad-free protected space</Badge>
      </div>

      <DashboardNav />

      <Alert variant="info" title="Anti-bypass protection active">
        For deposit and dispute protection, phone numbers, WhatsApp/Telegram links, emails, UPI
        handles, and direct-payment requests are automatically flagged or blocked.
      </Alert>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="warning">{notice}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading conversations...</p>
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={<MessageCircle className="h-6 w-6" />}
          title="No conversations yet"
          description="Open any listing and select 'Chat with owner' to ask about fit, condition, or pickup timing."
          action={
            <Link href="/explore" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
              Explore listings
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Conversations sidebar */}
          <Card className="p-3 space-y-1.5 lg:col-span-4 max-h-[560px] overflow-y-auto">
            {conversations.map((conv) => {
              const isSelected = conv.id === activeId;
              const preview = conv.messages[0]?.body ?? 'No messages yet';
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={cn(
                    'w-full rounded-xl p-3 text-left transition',
                    isSelected
                      ? 'bg-brand-soft text-brand border border-brand-border'
                      : 'hover:bg-canvas text-ink border border-transparent'
                  )}
                >
                  <p className="truncate text-sm font-semibold">{conv.listing.title}</p>
                  <p className="text-xs text-ink-subtle">{conv.listing.city}</p>
                  <p className="mt-1 truncate text-xs text-ink-muted">{preview}</p>
                </button>
              );
            })}
          </Card>

          {/* Active thread */}
          <Card className="flex flex-col lg:col-span-8 h-[560px] overflow-hidden">
            {activeConv ? (
              <>
                <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">
                      {activeConv.listing.title}
                    </p>
                    <p className="text-xs text-ink-muted">
                      Approximate area only until booking payment is confirmed
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleBlockOtherUser}>
                    <UserX className="h-3.5 w-3.5" />
                    Block
                  </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-canvas/50">
                  {messages.length === 0 ? (
                    <p className="text-center text-sm text-ink-subtle pt-12">
                      Start the conversation by asking about dates, size, or accessories.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const isMine = myUserId !== null && m.senderId === myUserId;
                      return (
                        <div
                          key={m.id}
                          className={cn('flex flex-col gap-1', isMine ? 'items-end' : 'items-start')}
                        >
                          <div
                            className={cn(
                              'max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm',
                              m.isRedacted
                                ? 'border border-red-200 bg-red-50 text-red-900'
                                : isMine
                                  ? 'bg-brand text-white'
                                  : 'border border-line bg-surface text-ink'
                            )}
                          >
                            <p>{m.body}</p>
                            {m.moderationAction === 'FLAG_FOR_REVIEW' ? (
                              <p className="mt-1 flex items-center gap-1 text-[11px] opacity-80">
                                <ShieldAlert className="h-3 w-3" />
                                Flagged for safety review
                              </p>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-ink-subtle px-1">
                            <span>
                              {new Date(m.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {!isMine ? (
                              <button
                                type="button"
                                onClick={() => handleReport(m.id)}
                                className="inline-flex items-center gap-1 hover:text-red-600"
                              >
                                <Flag className="h-3 w-3" />
                                Report
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 border-t border-line bg-surface p-3.5"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Ask about size, condition, or pickup time..."
                    className="h-11 flex-1 rounded-xl border border-line-strong bg-canvas px-4 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                  <Button type="submit" disabled={sending || !draft.trim()}>
                    <Send className="h-4 w-4" />
                    Send
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-sm text-ink-muted">
                Select a conversation to view messages.
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

export default function MessagesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="container-app py-10 text-sm text-ink-muted">Loading messages...</div>
      }
    >
      <MessagesContent />
    </React.Suspense>
  );
}
