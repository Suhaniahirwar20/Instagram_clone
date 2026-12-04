"use client";

import MobileNav from "@/components/insta/MobileNav";
import Sidebar from "@/components/insta/Sidebar";
import axiosInstance from "@/lib/axios";

import { DMessage } from "@/lib/mock-data";
import { socket } from "@/lib/socket";
import useAuthStore from "@/store/authStore";
import { useTranslations, useLocale } from "next-intl";

import {
  Check,
  CheckCheck,
  ChevronLeft,
  Edit,
  Heart,
  ImageIcon,
  Info,
  Mic,
  Phone,
  Search,
  Send,
  Smile,
  Sparkles,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const page = () => {
  const t = useTranslations("Common");
  const locale = useLocale();

  const user = useAuthStore((state) => state.user);
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<any[]>([]);
  const [message, setMessages] = useState<any[]>([]);
  const [activeConversation, setActiveConversation] = useState<any>(null);

  const [search, setSearch] = useState("");
  const [showChat, setShowChat] = useState(false);

  useEffect(() => {
    if (user?._id) {
      initialize();
    }
  }, [user?._id]);

  const initialize = async () => {
    try {
      setLoading(true);

      const followRes = await axiosInstance.get("/follow/following");

      const ids = followRes.data.users.map((u: any) => u._id);

      const convRes = await axiosInstance.post("/conversation", {
        receiverId: ids,
      });

      setConversations(convRes.data.conversations);

      if (convRes.data.conversations.length) {
        openConversation(convRes.data.conversations[0]);
      }
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  const openConversation = async (conversation: any) => {
    if (activeConversation) {
      socket.emit("leave-conversation", activeConversation._id);
    }

    socket.emit("join-conversation", conversation._id);

    setActiveConversation(conversation);
    setShowChat(true);

    const res = await axiosInstance.get(
      `/conversation/${conversation._id}/messages`,
    );

    setMessages(res.data.messages);

    await axiosInstance.put(`/conversation/${conversation._id}/seen`);
  };

  useEffect(() => {
    const receiveMessage = (newMessage: any) => {
      const messageConversationId =
        newMessage.conversation?._id || newMessage.conversation;

      if (String(messageConversationId) !== String(activeConversation?._id)) {
        return;
      }

      setMessages((prev) => {
        // Prevent duplicate messages
        const alreadyExists = prev.some(
          (m) => String(m._id) === String(newMessage._id),
        );

        if (alreadyExists) return prev;

        return [...prev, newMessage];
      });
    };

    socket.on("receive-message", receiveMessage);

    return () => {
      socket.off("receive-message", receiveMessage);
    };
  }, [activeConversation?._id]);

  useEffect(() => {
    const seenHandler = ({ conversationId }: any) => {
      if (conversationId !== activeConversation?._id) return;

      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          isSeen: true,
        })),
      );
    };

    socket.on("messages-seen", seenHandler);

    return () => {
      socket.off("messages-seen", seenHandler);
    };
  }, [activeConversation]);

  // Search by username or full name
  const filtered = conversations.filter((c: any) => {
    const other = c.participants?.find((p: any) => p._id !== user?._id);

    if (!other) return false;

    const searchText = search.toLowerCase();

    return (
      other.username?.toLowerCase().includes(searchText) ||
      other.fullName?.toLowerCase().includes(searchText)
    );
  });
  // Calculate total unread messages
  const totalUnread = 0;

  return (
    <div className="bg-ig-surface min-h-screen">
      <Sidebar />
      <div
        className="md:pl-[72px] xl:pl-[244px] pb-[50px] md:pb-0"
        style={{ height: "100dvh" }}
      >
        <div className="h-full flex border-x border-ig-border mx-auto max-w-[935px]">
          {/* Left: Conversation list */}
          <div
            className={`w-full md:w-[350px] xl:w-[397px] shrink-0 flex flex-col border-r border-ig-border h-full ${
              showChat ? "hidden md:flex" : "flex"
            }`}
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-3 shrink-0">
              <div className="flex items-center justify-between mb-4">
                <h1 className="text-base font-bold text-ig-text">
                  {user?.username}
                </h1>

                <div className="flex items-center gap-2">
                  <button className="text-ig-text hover:opacity-60 transition-opacity">
                    <Video size={22} strokeWidth={1.5} />
                  </button>

                  <button className="text-ig-text hover:opacity-60 transition-opacity">
                    <Edit size={22} strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="flex items-center bg-ig-hover rounded-lg px-3 py-2 gap-2">
                <Search size={16} className="text-ig-muted shrink-0" />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("search")}
                  className="flex-1 bg-transparent text-sm text-ig-text placeholder:text-ig-muted outline-none"
                />
              </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-ig-border shrink-0">
              <button className="flex-1 py-2 text-sm font-semibold text-ig-text border-b-2 border-ig-text">
                {t("messages")}
                {totalUnread > 0 && (
                  <span className="ml-2 bg-[#ed4956] text-white text-[10px] font-bold rounded-full w-4 h-4 inline-flex items-center justify-center">
                    {totalUnread}
                  </span>
                )}
              </button>

              <button className="flex-1 py-2 text-sm text-ig-muted hover:text-ig-text transition-colors">
                {t("messageRequests")}
              </button>
            </div>

            {/* Conversation list */}
            <div className="flex-1 overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-6 text-ig-muted">
                  <Search size={22} />
                  <p>{t("noResultsFound")}</p>
                </div>
              ) : (
                filtered.map((conversation) => (
                  <ConversationItem
                    key={conversation._id}
                    conversation={conversation}
                    active={conversation._id === activeConversation?._id}
                    currentUserId={user._id}
                    locale={locale}
                    onClick={() => openConversation(conversation)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Right: Chat panel */}
          <div
            className={`flex-1 flex flex-col h-full min-w-0 ${
              showChat ? "flex" : "hidden md:flex"
            }`}
          >
            {activeConversation ? (
              <ChatPanel
                conv={activeConversation}
                messages={message}
                user={user}
                onBack={() => setShowChat(false)}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-8">
                <div className="w-20 h-20 rounded-full border-2 border-ig-text flex items-center justify-center">
                  <Send size={32} strokeWidth={1} className="text-ig-text" />
                </div>

                <h2 className="text-xl font-light text-ig-text">
                  {t("yourMessages")}
                </h2>

                <p className="text-sm text-ig-muted max-w-[280px]">
                  {t("sendPrivateMessages")}
                </p>

                <button className="px-4 py-2 bg-[#0095f6] text-white text-sm font-semibold rounded-lg hover:bg-[#1877f2] transition-colors disabled:opacity-50">
                  {t("sendMessage")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <MobileNav />
    </div>
  );
};

function ChatPanel({ conv, messages, user, setMessages, onBack }: any) {
  const t = useTranslations("Common");
  const locale = useLocale();

  const participant = conv.participants.find((p: any) => p._id !== user._id);
  const [rewriting, setrewriting] = useState(false);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showAiMenu, setShowAiMenu] = useState(false);
  const aiMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleTyping = ({ conversationId }: any) => {
      if (conversationId === conv._id) {
        setTyping(true);
      }
    };

    const handleStopTyping = ({ conversationId }: any) => {
      if (conversationId === conv._id) {
        setTyping(false);
      }
    };

    socket.on("typing", handleTyping);
    socket.on("stop-typing", handleStopTyping);

    return () => {
      socket.off("typing", handleTyping);
      socket.off("stop-typing", handleStopTyping);
    };
  }, [conv._id]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (aiMenuRef.current && !aiMenuRef.current.contains(e.target as Node)) {
        setShowAiMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const rewriteMessage = async (tone: string) => {
    if (!input.trim()) return;
    try {
      setrewriting(true);
      const res = await axiosInstance.post("/ai/rewrite", {
        message: input,
        tone,
      });
      setInput(res.data.message);
    } catch (error) {
      console.log(error);
    } finally {
      setrewriting(false);
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  useEffect(() => {
    return () => {
      if (typingRef.current) {
        clearTimeout(typingRef.current);
      }
    };
  }, []);

  const send = async () => {
    const text = input.trim();

    if (!text || rewriting) return;

    try {
      await axiosInstance.post(`/conversation/${conv._id}/message`, { text });

      setInput("");

      socket.emit("stop-typing", {
        conversationId: conv._id,
        userId: user._id,
      });
    } catch (error) {
      console.error("Message sending error:", error);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };
  const groupedMessages: { date: string; msgs: DMessage[] }[] = [];
  messages.forEach((msg: any) => {
    const d = new Date(msg.createdAt).toDateString();
    const last = groupedMessages[groupedMessages.length - 1];
    if (last?.date === d) last.msgs.push(msg);
    else groupedMessages.push({ date: d, msgs: [msg] });
  });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-ig-border bg-ig-surface shrink-0">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="mr-1 text-ig-text hover:opacity-60"
              aria-label={t("backToConversations")}
            >
              <ChevronLeft size={24} strokeWidth={1.5} />
            </button>
          )}

          <Link
            href={`/profile/${participant.username}`}
            className="flex items-center gap-3"
          >
            <div className="relative">
              <img
                src={participant.profilePicture}
                alt={participant.username}
                className="w-10 h-10 rounded-full object-cover"
              />
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white" />
            </div>

            <div>
              <p className="text-sm font-semibold text-ig-text">
                {participant.username}
              </p>
              <p className="text-xs text-ig-muted">{t("demoConversation")}</p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-4">
          <button className="text-ig-text hover:opacity-60 transition-opacity">
            <Phone size={22} strokeWidth={1.5} />
          </button>

          <button className="text-ig-text hover:opacity-60 transition-opacity">
            <Video size={22} strokeWidth={1.5} />
          </button>

          <button className="text-ig-text hover:opacity-60 transition-opacity">
            <Info size={22} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-2 scrollbar-hide">
        {/* Participant profile */}
        <div className="flex flex-col items-center gap-2 py-6 mb-2">
          <img
            src={participant.profilePicture}
            alt={participant.username}
            className="w-20 h-20 rounded-full object-cover"
          />

          <p className="text-base font-semibold text-ig-text">
            {participant.username}
          </p>

          <p className="text-sm text-ig-muted">{participant.fullName}</p>

          <Link
            href={`/profile/${participant.username}`}
            className="mt-1 px-4 py-1.5 text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors"
          >
            {t("viewProfile")}
          </Link>
        </div>

        {groupedMessages.length === 0 && (
          <p className="text-center text-sm text-ig-muted py-4">
            {t("noMessagesYet")}
          </p>
        )}

        {groupedMessages.map(({ date, msgs }) => (
          <div key={date} className="flex flex-col gap-2">
            <div className="flex items-center gap-3 my-2">
              <div className="flex-1 h-px bg-ig-border" />

              <span className="text-xs text-ig-muted">
                {new Date(date).toLocaleDateString(locale, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </span>

              <div className="flex-1 h-px bg-ig-border" />
            </div>

            {msgs.map((msg: any) => (
              <MessageBubble
                key={msg._id}
                msg={msg}
                userId={user._id}
                participant={participant}
              />
            ))}
          </div>
        ))}

        {typing && (
          <div className="flex items-end gap-2 ">
            <img
              src={participant.profilePicture}
              alt={participant.username}
              className="w-7 h-7 rounded-full object-cover shrink-0"
            />
            <div className="bg-ig-hover rounded-3xl rounded-bl-md px-4 py-3 flex items-center gap-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-2 h-2 bg-ig-muted rounded-full animate-bounce"
                  style={{
                    animationDelay: `${i * 0.15}s`,
                    animationDuration: "0.8s",
                  }}
                />
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Message input */}
      <div className="border-t border-ig-border px-4 py-3 flex items-center gap-3 bg-ig-surface shrink-0">
        <button
          type="button"
          title={t("emojiPickerLater")}
          className="text-[#0095f6] hover:opacity-70 transition-opacity shrink-0"
        >
          <Smile size={22} />
        </button>

        <div className="relative" ref={aiMenuRef}>
          <button
            type="button"
            onClick={() => setShowAiMenu((prev) => !prev)}
            disabled={rewriting}
            className="text-purple-500 hover:text-purple-600 transition p-1 rounded-full hover:bg-gray-100"
          >
            <Sparkles size={20} className={rewriting ? "animate-spin" : ""} />
          </button>

          {showAiMenu && (
            <div className="absolute bottom-10 left-0 z-50 w-48 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl animate-in fade-in zoom-in-95 duration-150">
              <div className="border-b px-3 py-2 text-xs font-semibold text-gray-500">
                {t("rewriteWithAI")}
              </div>

              {[
                { tone: "friendly", icon: "😊", label: t("friendly") },
                { tone: "casual", icon: "😎", label: t("casual") },
                { tone: "professional", icon: "💼", label: t("professional") },
                { tone: "funny", icon: "😂", label: t("funny") },
                { tone: "romantic", icon: "❤️", label: t("romantic") },
              ].map((item) => (
                <button
                  key={item.tone}
                  type="button"
                  disabled={rewriting}
                  onClick={async () => {
                    setShowAiMenu(false);
                    await rewriteMessage(item.tone);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm hover:bg-gray-100 transition-colors disabled:opacity-50"
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 flex items-center bg-ig-hover rounded-full px-4 py-2 gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              socket.emit("typing", {
                conversationId: conv._id,
                userId: user._id,
              });
              if (typingRef.current) {
                clearTimeout(typingRef.current);
              }

              typingRef.current = setTimeout(() => {
                socket.emit("stop-typing", {
                  conversationId: conv._id,
                  userId: user._id,
                });
              }, 1000);
            }}
            onKeyDown={handleKeyDown}
            disabled={rewriting}
            placeholder={
              rewriting ? t("aiRewriting") : t("messagePlaceholder")
            }
            className="flex-1 min-w-0 bg-transparent text-sm text-ig-text placeholder:text-ig-muted outline-none"
          />

          {input.trim() ? (
            <button
              type="button"
              onClick={send}
              className="text-sm font-semibold text-[#0095f6] hover:text-[#1877f2] shrink-0"
            >
              {t("send")}
            </button>
          ) : (
            <button
              type="button"
              title={t("voiceMessagesLater")}
              className="text-[#0095f6] hover:opacity-70 shrink-0"
            >
              <Mic size={18} />
            </button>
          )}
        </div>

        {!input.trim() && (
          <>
            <button
              type="button"
              title={t("imageSharingLater")}
              className="text-ig-text hover:opacity-60 shrink-0"
            >
              <ImageIcon size={22} strokeWidth={1.5} />
            </button>

            <button
              type="button"
              title={t("quickReactionsLater")}
              className="text-ig-text hover:opacity-60 shrink-0"
            >
              <Heart size={22} strokeWidth={1.5} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────

function MessageBubble({
  msg,
  participant,
  userId,
}: {
  msg: DMessage;
  participant: any;
  userId: string;
}) {
  const senderId = msg.sender?._id || msg.sender || msg.senderId;
  const isMe = String(senderId) === String(userId);
  const [reaction, setReaction] = useState(msg.reactionEmoji ?? "");
  const emojis = ["❤️", "😂", "😮", "😢", "😡", "👍"];
  return (
    <div
      className={`flex items-end gap-2 group ${isMe ? "flex-row-reverse" : ""}`}
    >
      {!isMe && (
        <img
          src={participant?.profilePicture || "/default-avatar.png"}
          alt={participant?.username}
          className="w-7 h-7 rounded-full object-cover shrink-0 mb-0.5"
        />
      )}

      <div className="relative max-w-[70%]">
        <div
          className={`px-4 py-2.5 rounded-3xl text-sm leading-snug cursor-pointer ${
            isMe
              ? "bg-[#0095f6] text-white rounded-br-md"
              : "bg-ig-hover text-ig-text rounded-bl-md"
          }`}
          onDoubleClick={() => {
            setReaction("❤️");
          }}
        >
          {msg.text}
        </div>

        {/* Reaction */}
        {reaction && (
          <button
            onClick={() => setReaction("")}
            className={`absolute -bottom-3 text-sm ${isMe ? "left-2" : "right-2"}`}
          >
            {reaction}
          </button>
        )}

        {/* Hover reaction picker */}
        <div
          className={`absolute top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-1 bg-ig-surface rounded-full shadow-md border border-ig-border px-2 py-1 z-10 ${
            isMe ? "right-full mr-2" : "left-full ml-2"
          }`}
        >
          {emojis.map((e) => (
            <button
              key={e}
              onClick={() => setReaction(reaction === e ? "" : e)}
              className="hover:scale-125 transition-transform text-base"
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      {/* Read receipt */}
      {isMe && (
        <span className="text-[10px] text-ig-muted mb-1 self-end">
          {msg.isSeen ? (
            <CheckCheck size={13} className="text-[#0095f6]" />
          ) : (
            <Check size={13} className="text-ig-muted" />
          )}
        </span>
      )}
    </div>
  );
}

function ConversationItem({
  conversation,
  active,
  onClick,
  currentUserId,
  locale,
}: {
  conversation: any;
  active: boolean;
  onClick: () => void;
  currentUserId: string;
  locale: string;
}) {
  const t = useTranslations("Common");
  const participant = conversation.participants?.find(
    (p: any) => String(p._id) !== String(currentUserId),
  );

  const last = conversation.lastMessage;

  const isMe =
    last?.sender &&
    String(last.sender._id || last.sender) === String(currentUserId);

  const preview = last
    ? `${isMe ? t("youPrefix") : ""}${last.text || t("sentAttachment")}`
    : t("startConversation");

  const time = conversation.lastMessageAt
    ? new Date(conversation.lastMessageAt).toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  if (!participant) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-ig-hover transition-colors text-left ${
        active ? "bg-ig-hover" : ""
      }`}
    >
      {/* Profile picture */}
      <img
        src={participant.profilePicture || "/default-avatar.png"}
        alt={participant.username}
        className="w-14 h-14 rounded-full object-cover shrink-0"
      />

      {/* Conversation information */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-ig-text truncate">
            {participant.username}
          </span>

          <span className="text-xs text-ig-muted shrink-0">{time}</span>
        </div>

        <p className="text-sm text-ig-muted truncate mt-0.5">{preview}</p>
      </div>
    </button>
  );
}

export default page;
