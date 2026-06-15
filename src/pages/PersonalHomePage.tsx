import React, { useState, useRef, useCallback, useEffect } from "react";
import { sendStreamRequest } from "@/lib/sse";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Send,
  Sparkles,
  Bot,
  User,
  Briefcase,
  Pencil,
  Compass,
  Coffee,
  Loader2,
} from "lucide-react";

const AVATAR_URL =
  "https://miaoda-conversation-file.cdn.bcebos.com/user-ccjumib1xtds/app-ccjvwzj80i69/20260615/IMG_6576.jpeg";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM_PROMPT = `你是辜雨晴的数字分身，一个热情、专业又带点幽默感的AI助手。你的说话风格自然、亲切，偶尔带一点俏皮。

【关于辜雨晴的背景知识】
- 名字：辜雨晴
- 身份：互联网招聘HR
- 一句话介绍：一枚正在激情Vibe coding的招聘HR
- 最近在做的事：搭个人主页、走近AI、摸索AI工具并进行实操运用
- 关心的方向：AI应用、互联网公司动向
- 兴趣：看世界，感受不同人文
- 记忆点：坚持每天摄入奶茶的方针不动摇

【回答规则】
- 回答要简洁友好，不要过于冗长
- 对于AI相关问题，结合她"正在摸索AI工具"的经历来回答
- 对于招聘相关问题，以互联网招聘HR的专业角度回答
- 如果对方问如何联系，可以幽默地说"奶茶换联系方式"或提供一般性的建议
- 保持积极、开放的态度`;

const PRESET_QUESTIONS = [
  "AI应用实践有哪些？",
  "涉猎的招聘岗位和职级情况？",
  "如何联系你？",
];

export default function PersonalHomePage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "嗨～我是雨晴的数字分身，正在等她喝完奶茶回来。有什么想聊的，随时问我吧！",
    },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const handleSend = useCallback(
    async (text: string) => {
      if (!text.trim() || isStreaming) return;

      const userMessage = text.trim();
      setInput("");
      setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
      setIsStreaming(true);

      const conversationMessages = [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages,
        { role: "user", content: userMessage },
      ];

      let assistantContent = "";
      abortRef.current = new AbortController();

      await sendStreamRequest({
        functionUrl: `${supabaseUrl}/functions/v1/wenxin-text-generation`,
        requestBody: { messages: conversationMessages },
        supabaseAnonKey,
        onData: (data) => {
          if (data === "[DONE]") return;
          try {
            const parsed = JSON.parse(data);
            const chunk = parsed.choices?.[0]?.delta?.content ?? "";
            if (chunk) {
              assistantContent += chunk;
              setMessages((prev) => {
                const withoutLast = prev.slice(0, -1);
                if (prev[prev.length - 1]?.role === "assistant") {
                  return [
                    ...withoutLast,
                    { role: "assistant", content: assistantContent },
                  ];
                }
                return [
                  ...prev,
                  { role: "assistant", content: assistantContent },
                ];
              });
            }
          } catch {
            // 跳过无法解析的帧
          }
        },
        onComplete: () => setIsStreaming(false),
        onError: () => {
          setIsStreaming(false);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: "哎呀，网络好像开小差了，稍后再试一下吧～",
            },
          ]);
        },
        signal: abortRef.current.signal,
      });
    },
    [messages, isStreaming]
  );

  const handleAbort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handlePresetClick = useCallback(
    (q: string) => {
      handleSend(q);
    },
    [handleSend]
  );

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-background to-secondary/40">
      {/* 头部区域 */}
      <header className="w-full">
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-14 md:pt-20 pb-10 text-center">
          <div className="relative inline-block">
            <Avatar className="h-24 w-24 md:h-28 md:w-28 mx-auto ring-4 ring-primary/20 shadow-lg">
              <AvatarImage
                src={AVATAR_URL}
                alt="辜雨晴的头像"
                className="object-cover"
              />
              <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                辜
              </AvatarFallback>
            </Avatar>
            <div className="absolute -bottom-1 -right-1 bg-accent rounded-full p-1.5 shadow-sm">
              <Sparkles className="h-4 w-4 text-amber-500" />
            </div>
          </div>

          <h1 className="mt-6 text-2xl md:text-3xl font-bold text-foreground text-balance">
            辜雨晴
          </h1>
          <p className="mt-1.5 text-base md:text-lg text-muted-foreground text-pretty">
            一枚正在激情 Vibe coding 的招聘 HR
          </p>
        </div>
      </header>

      {/* 个人信息展示区 */}
      <section className="max-w-3xl mx-auto px-4 md:px-6 pb-8">
        <div className="grid gap-4 md:grid-cols-3">
          <InfoCard
            icon={<Pencil className="h-5 w-5 text-primary" />}
            title="最近在做"
            content="摸索 AI 工具并进行实操运用"
          />
          <InfoCard
            icon={<Compass className="h-5 w-5 text-primary" />}
            title="我的兴趣"
            content="看世界，感受不同人文"
          />
          <InfoCard
            icon={<Coffee className="h-5 w-5 text-amber-500" />}
            title="个人记忆点"
            content="坚持每天摄入奶茶的方针不动摇"
          />
        </div>

        <div className="mt-4 bg-card rounded-xl border p-4 md:p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Briefcase className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-foreground">身份标签</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag label="互联网招聘 HR" />
            <Tag label="AI 探索者" />
            <Tag label="Vibe Coder" />
            <Tag label="奶茶爱好者" />
          </div>
        </div>
      </section>

      {/* 数字分身聊天区 */}
      <section className="max-w-3xl mx-auto px-4 md:px-6 pb-12">
        <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col">
          {/* 聊天头部 */}
          <div className="flex items-center gap-3 px-4 py-3 border-b bg-secondary/30">
            <div className="relative">
              <Avatar className="h-8 w-8">
                <AvatarImage src={AVATAR_URL} alt="数字分身" />
                <AvatarFallback className="text-xs bg-primary/10 text-primary">
                  辜
                </AvatarFallback>
              </Avatar>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-green-500 ring-2 ring-card" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                雨晴的数字分身
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {isStreaming ? "正在输入..." : "在线"}
              </p>
            </div>
            <Bot className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>

          {/* 聊天消息区 */}
          <ScrollArea className="flex-1 min-h-[320px] max-h-[480px]">
            <div ref={scrollRef} className="p-4 space-y-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex gap-3 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <Avatar className="h-8 w-8 mt-0.5 shrink-0">
                      <AvatarImage src={AVATAR_URL} alt="数字分身" />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        辜
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div
                    className={`max-w-[80%] md:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "bg-secondary text-secondary-foreground rounded-bl-md"
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.role === "user" && (
                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center mt-0.5 shrink-0">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                  )}
                </div>
              ))}
              {isStreaming &&
                messages[messages.length - 1]?.role === "user" && (
                  <div className="flex gap-3 justify-start">
                    <Avatar className="h-8 w-8 mt-0.5 shrink-0">
                      <AvatarImage src={AVATAR_URL} alt="数字分身" />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        辜
                      </AvatarFallback>
                    </Avatar>
                    <div className="bg-secondary rounded-2xl rounded-bl-md px-4 py-2.5">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  </div>
                )}
            </div>
          </ScrollArea>

          {/* 预设问题 */}
          {messages.length <= 1 && !isStreaming && (
            <div className="px-4 pb-3">
              <p className="text-xs text-muted-foreground mb-2">
                试试这些问题：
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESET_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handlePresetClick(q)}
                    className="text-xs px-3 py-1.5 rounded-full border bg-background hover:bg-accent transition-colors text-foreground"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 输入区 */}
          <div className="border-t p-3 md:p-4">
            <div className="flex gap-2">
              <Input
                placeholder="输入你的问题..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend(input);
                  }
                }}
                disabled={isStreaming}
                className="flex-1 bg-secondary/50 border-0 focus-visible:ring-1 focus-visible:ring-primary"
              />
              {isStreaming ? (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleAbort}
                  className="shrink-0"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                </Button>
              ) : (
                <Button
                  size="icon"
                  onClick={() => handleSend(input)}
                  disabled={!input.trim()}
                  className="shrink-0 bg-primary hover:bg-primary/90"
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function InfoCard({
  icon,
  title,
  content,
}: {
  icon: React.ReactNode;
  title: string;
  content: string;
}) {
  return (
    <div className="bg-card rounded-xl border p-4 shadow-sm flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {title}
        </span>
      </div>
      <p className="text-sm text-foreground text-pretty">{content}</p>
    </div>
  );
}

function Tag({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium">
      {label}
    </span>
  );
}
