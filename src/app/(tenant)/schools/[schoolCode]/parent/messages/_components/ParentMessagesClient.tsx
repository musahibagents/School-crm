"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { getPusherClient } from "@/lib/pusher-client";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { ArrowLeft, MessageSquarePlus, Search, Send } from "lucide-react";

interface ThreadSummary {
  threadId: string;
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
    senderId: string;
  };
  unreadCount: number;
  otherUser: {
    id: string;
    name: string;
    role: string;
    photoUrl: string | null;
  };
}

interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt: string;
  threadId: string;
  sender: { id: string; name: string; role: string; photoUrl: string | null };
  receiver: { id: string; name: string; role: string; photoUrl: string | null };
}

interface TeacherResult {
  id: string;
  name: string;
  role: string;
  uniqueId: string;
}

interface ParentMessagesClientProps {
  schoolCode: string;
  currentUserId: string;
  currentUserName: string;
}

export function ParentMessagesClient({
  schoolCode,
  currentUserId,
  currentUserName,
}: ParentMessagesClientProps) {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [teachers, setTeachers] = useState<TeacherResult[]>([]);
  const [searching, setSearching] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const selectedThreadData = threads.find((t) => t.threadId === selectedThread);

  const fetchThreads = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/messages");
      if (res.ok) {
        const data = await res.json();
        setThreads(data.threads);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMessages = useCallback(async (threadId: string) => {
    try {
      const res = await fetch(`/api/v1/messages/${threadId}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages);
      }
    } catch {
      // ignore
    }
  }, []);

  const markAsRead = useCallback(async (threadId: string) => {
    try {
      await fetch(`/api/v1/messages/${threadId}`, { method: "PATCH" });
      setThreads((prev) =>
        prev.map((t) => (t.threadId === threadId ? { ...t, unreadCount: 0 } : t))
      );
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchThreads();
  }, [fetchThreads]);

  useEffect(() => {
    if (selectedThread) {
      fetchMessages(selectedThread);
      markAsRead(selectedThread);
    }
  }, [selectedThread, fetchMessages, markAsRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Pusher
  useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return;

    const channel = pusher.subscribe(`private-user-${currentUserId}`);
    channel.bind("new-message", (data: { threadId: string; id: string; senderId: string; senderName: string; content: string; createdAt: string }) => {
      if (data.threadId === selectedThread) {
        setMessages((prev) => [
          ...prev,
          {
            id: data.id,
            senderId: data.senderId,
            receiverId: currentUserId,
            content: data.content,
            createdAt: data.createdAt,
            threadId: data.threadId,
            sender: { id: data.senderId, name: data.senderName, role: "", photoUrl: null },
            receiver: { id: currentUserId, name: currentUserName, role: "PARENT", photoUrl: null },
          },
        ]);
        markAsRead(data.threadId);
      }
      fetchThreads();
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`private-user-${currentUserId}`);
    };
  }, [currentUserId, currentUserName, selectedThread, fetchThreads, markAsRead]);

  async function handleSend() {
    if (!newMessage.trim() || !selectedThreadData || sendingMessage) return;
    setSendingMessage(true);
    try {
      const res = await fetch("/api/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: selectedThreadData.otherUser.id,
          content: newMessage.trim(),
          threadId: selectedThread,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, data.message]);
        setNewMessage("");
        fetchThreads();
      }
    } catch {
      // ignore
    } finally {
      setSendingMessage(false);
    }
  }

  // Search teachers of children
  useEffect(() => {
    const timeout = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/v1/messages/search-users?q=${encodeURIComponent(searchQuery)}&role=PROFESSOR`
        );
        if (res.ok) {
          const data = await res.json();
          setTeachers(data.users ?? []);
        }
      } catch {
        // ignore
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery, showNewConversation]);

  function startConversation(user: TeacherResult) {
    const threadId = [currentUserId, user.id].sort().join("-");
    const existing = threads.find((t) => t.threadId === threadId);
    if (existing) {
      setSelectedThread(threadId);
    } else {
      setThreads((prev) => [
        {
          threadId,
          lastMessage: { id: "", content: "", createdAt: new Date().toISOString(), senderId: currentUserId },
          unreadCount: 0,
          otherUser: { id: user.id, name: user.name, role: user.role, photoUrl: null },
        },
        ...prev,
      ]);
      setSelectedThread(threadId);
    }
    setShowNewConversation(false);
    setSearchQuery("");
  }

  function formatTime(dateStr: string) {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 86400000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (diff < 604800000) return d.toLocaleDateString([], { weekday: "short" });
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  const showMobileThread = selectedThread !== null;

  return (
    <div className="h-[calc(100vh-8rem)]">
      <Card className="h-full flex overflow-hidden">
        {/* Left panel */}
        <div
          className={cn(
            "w-full md:w-80 lg:w-96 border-r flex flex-col shrink-0",
            showMobileThread && "hidden md:flex"
          )}
        >
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-lg font-semibold">Messages</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowNewConversation(!showNewConversation)}
            >
              <MessageSquarePlus className="h-5 w-5" />
            </Button>
          </div>

          {showNewConversation && (
            <div className="p-3 border-b space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Your children&apos;s teachers:</p>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Filter teachers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              {searching ? (
                <p className="text-xs text-muted-foreground text-center py-2">Loading...</p>
              ) : teachers.length > 0 ? (
                <div className="max-h-48 overflow-y-auto space-y-1">
                  {teachers.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => startConversation(t)}
                      className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-muted text-left"
                    >
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="text-xs">
                          {t.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{t.name}</p>
                        <p className="text-xs text-muted-foreground">{t.uniqueId}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-2">No teachers found</p>
              )}
            </div>
          )}

          <ScrollArea className="flex-1">
            {loading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="animate-pulse flex gap-3 p-3">
                    <div className="h-10 w-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-24 bg-muted rounded" />
                      <div className="h-3 w-40 bg-muted rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : threads.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <MessageSquarePlus className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No conversations yet</p>
                <p className="text-xs mt-1">Message your child&apos;s teacher using the + button</p>
              </div>
            ) : (
              <div className="p-2 space-y-0.5">
                {threads.map((thread) => (
                  <button
                    key={thread.threadId}
                    onClick={() => setSelectedThread(thread.threadId)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors",
                      selectedThread === thread.threadId ? "bg-primary/10" : "hover:bg-muted"
                    )}
                  >
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarFallback>
                        {thread.otherUser.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium truncate">{thread.otherUser.name}</p>
                        <span className="text-[10px] text-muted-foreground shrink-0 ml-2">
                          {formatTime(thread.lastMessage.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-0.5">
                        <p className="text-xs text-muted-foreground truncate">
                          {thread.lastMessage.senderId === currentUserId && "You: "}
                          {thread.lastMessage.content}
                        </p>
                        {thread.unreadCount > 0 && (
                          <Badge variant="default" className="ml-2 h-5 min-w-[20px] text-[10px] shrink-0">
                            {thread.unreadCount}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Right panel */}
        <div
          className={cn(
            "flex-1 flex flex-col",
            !showMobileThread && "hidden md:flex"
          )}
        >
          {selectedThread && selectedThreadData ? (
            <>
              <div className="p-4 border-b flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  onClick={() => setSelectedThread(null)}
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <Avatar className="h-9 w-9">
                  <AvatarFallback>
                    {selectedThreadData.otherUser.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-semibold">{selectedThreadData.otherUser.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {selectedThreadData.otherUser.role.toLowerCase().replace("_", " ")}
                  </p>
                </div>
              </div>

              <ScrollArea className="flex-1 p-4">
                <div className="space-y-3">
                  {messages.map((msg) => {
                    const isMine = msg.senderId === currentUserId;
                    return (
                      <div
                        key={msg.id}
                        className={cn("flex", isMine ? "justify-end" : "justify-start")}
                      >
                        <div
                          className={cn(
                            "max-w-[75%] rounded-2xl px-4 py-2.5",
                            isMine
                              ? "bg-primary text-primary-foreground rounded-br-md"
                              : "bg-muted rounded-bl-md"
                          )}
                        >
                          <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                          <p
                            className={cn(
                              "text-[10px] mt-1",
                              isMine ? "text-primary-foreground/70" : "text-muted-foreground"
                            )}
                          >
                            {formatTime(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>

              <div className="p-4 border-t">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" size="icon" disabled={!newMessage.trim() || sendingMessage}>
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <MessageSquarePlus className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Select a conversation or start a new one</p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
