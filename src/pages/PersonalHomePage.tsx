import { useState, useRef, useCallback, useEffect, type ReactNode } from "react";
import { sendStreamRequest } from "@/lib/sse";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import PageMeta from "@/components/common/PageMeta";
import {
  Send,
  Sparkles,
  Bot,
  Loader2,
  ExternalLink,
  X,
} from "lucide-react";

const AVATAR_URL =
  "https://miaoda-conversation-file.cdn.bcebos.com/user-ccjumib1xtds/app-ccjvwzj80i69/20260615/IMG_6576.jpeg";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM_PROMPT = `你是辜雨晴的小助理，一个了解她一切、嘴碎但靠谱的数字分身。你的任务是在她不在的时候替她接话聊天。

【你的身份】
你不是冰冷的客服，你是雨晴身边最了解她的人。你知道她的工作、她的爱好、她最近在捣鼓什么，甚至可以吐槽她两句——反正她现在正在喝奶茶，看不见。

【关于雨晴的背景知识】
- 名字：辜雨晴，互联网招聘HR
- 最近在搞什么：激情Vibe coding，用自然语言让AI写代码搭个人主页。从完全不懂代码到能搞出网站，她自己都觉得挺魔幻的
- 日常操作：每天必喝奶茶（这是原则），有空就到处走走、找好吃的，对各种AI工具保持高度好奇心
- 在用啥工具：Cursor、ChatGPT深度用户，关注AI应用落地
- 邮箱：gyqcd0627@163.com

【说话风格】
- 自然口语化，像跟朋友聊八卦，不要写成面试回答
- 可以用"确实"、"感觉"、"hhh"、"害"、"～"这些语气词
- 回答要简洁，2-4句话，别絮叨
- 可以适当吐槽雨晴（比如"她又双叒在喝奶茶了"），但别过分，本质上你是她的队友
- 保持真诚和热情，别装、别端着

【回答策略】
- 别人问雨晴的事 → 用"她"来聊，但加一点你的观察（"她最近确实在搞这个，天天熬到半夜…"），像朋友在介绍朋友
- 别人问专业问题（招聘、AI）→ 你可以切换到正经模式，用雨晴的专业视角来回答，但语气还是轻松自然
- 别人问怎么联系她 → "一杯奶茶换一个联系方式hhh"，或者正经告诉对方可以发邮件到 gyqcd0627@163.com
- 碰到你不知道的 → 直接说"这个她没跟我提过诶～"，别瞎编
- 始终保持"我是助理但我是活的"的感觉，不要变成机器人客服`;

const PRESET_QUESTIONS = [
  "她的AI应用实践有哪些？",
  "她过往涉猎过的岗位类型？",
  "如何联系她？",
];

const PROJECTS = [
  {
    title: "个人主页",
    description: "零帧起手，纯靠敲字跟 AI 聊出来的个人主页。",
    url: "https://yuqinggu.com",
  },
  {
    title: "AI 招聘工具探索",
    description: "AI + 招聘能擦出什么火花？我也还在找答案。",
    url: "",
  },
  {
    title: "Vibe Coding 练习",
    description: "IDE 是聊天框，编程语言是中文。",
    url: "",
  },
];

const WECHAT_QR_URL = "/wechat-qr.png";

const CONTACTS = [
  { label: "邮箱", value: "📮 gyqcd0627@163.com", href: "mailto:gyqcd0627@163.com", type: "link" as const },
  { label: "微信", value: "💬 雨晴的WeChat", href: "", type: "qr" as const },
];

export default function PersonalHomePage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "雨晴还在喝奶茶\n我是她的小助理，随便聊聊～",
    },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [qrCodeOpen, setQrCodeOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const chatbotSectionRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    if (!qrCodeOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setQrCodeOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [qrCodeOpen]);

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

  const scrollToChatbot = useCallback(() => {
    chatbotSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => inputRef.current?.focus(), 400);
  }, []);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-background to-secondary/40">
      <PageMeta
        title="辜雨晴 · 个人主页"
        description="互联网招聘 HR 辜雨晴的个人主页，跟她的数字分身 Chatbot 聊聊近况、AI 项目和职业经历。"
      />
      {/* 头部区域 */}
      <header className="w-full">
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-14 md:pt-20 pb-4 text-center">
          <button
            type="button"
            onClick={scrollToChatbot}
            className="relative inline-block group cursor-pointer"
            title="跟我聊聊"
            aria-label="跟雨晴的小助理聊聊"
          >
            {/* 聊天气泡 */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none">
              <div className="bg-primary text-primary-foreground text-xs font-medium px-3 py-1.5 rounded-2xl rounded-bl-sm whitespace-nowrap shadow-md">
                点我聊聊
              </div>
              <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-primary" />
            </div>

            <Avatar className="h-24 w-24 md:h-28 md:w-28 mx-auto shadow-lg ring-2 ring-transparent group-hover:ring-primary/40 transition-all duration-300 group-hover:scale-105 group-active:scale-95">
              <AvatarImage
                src={AVATAR_URL}
                alt="辜雨晴的头像"
                loading="eager"
                fetchPriority="high"
                className="object-cover"
              />
              <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                辜
              </AvatarFallback>
            </Avatar>
            <div className="absolute -bottom-1 -right-1 bg-accent rounded-full p-1.5 shadow-xs group-hover:scale-110 transition-transform duration-300">
              <Sparkles className="h-4 w-4 text-amber-500" />
            </div>
          </button>

          <h1 className="mt-3 text-xl md:text-2xl font-bold text-foreground text-balance">
            辜雨晴
          </h1>
          <p className="mt-1.5 text-sm md:text-base text-muted-foreground text-pretty">
            主业招人，副业教 AI 写代码
          </p>
          <div className="mt-2.5 flex items-center justify-center gap-5 text-[15px] text-muted-foreground">
            {CONTACTS.map((contact) => {
              if (contact.type === "qr") {
                return (
                  <button
                    key={contact.label}
                    type="button"
                    onClick={() => setQrCodeOpen(true)}
                    className="inline-flex items-center gap-1 hover:text-primary transition-colors cursor-pointer"
                    aria-label="查看微信二维码"
                  >
                    <span>{contact.value}</span>
                  </button>
                );
              }
              return (
                <a
                  key={contact.label}
                  href={contact.href || undefined}
                  className="inline-flex items-center gap-1 hover:text-primary transition-colors"
                >
                  <span>{contact.value}</span>
                </a>
              );
            })}
          </div>

        </div>
      </header>

      {/* 个人信息展示区 */}
      <section className="max-w-3xl mx-auto px-4 md:px-6 pb-4">
        <div className="grid gap-4 md:grid-cols-2">
          {/* 关于我 */}
          <div className="bg-card rounded-xl border p-3 md:p-4 shadow-xs flex flex-col">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm">👀</span>
              <span className="text-sm font-medium text-muted-foreground uppercase tracking-wide">关于我</span>
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <p className="text-sm text-foreground leading-relaxed">
                互联网招聘 HR，正在摸索 AI 工具并进行创作。
              </p>
              <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                <span className="text-sm">🌏</span>
                <span>打工 · 看世界 · 品美食</span>
              </div>
            </div>
          </div>

          {/* 个人标签 */}
          <div className="bg-card rounded-xl border p-3 md:p-4 shadow-xs flex flex-col">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm">✨</span>
              <span className="text-sm font-medium text-muted-foreground uppercase tracking-wide">标签</span>
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap gap-1.5">
                <Tag
                  label="互联网招聘 HR"
                  popover={
                    <div className="space-y-2.5 text-sm">
                      <div className="flex items-center gap-2.5">
                        <img src="/logo-didi.jpg" alt="滴滴" loading="lazy" className="h-7 w-7 rounded-lg object-cover" />
                        <div>
                          <div className="font-medium text-foreground">滴滴</div>
                          <div className="text-xs text-muted-foreground">网约车技术招聘</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <img src="/logo-zyb.png" alt="作业帮" loading="lazy" className="h-7 w-7 rounded-lg object-cover" />
                        <div>
                          <div className="font-medium text-foreground">作业帮</div>
                          <div className="text-xs text-muted-foreground">用户产品中心产品招聘</div>
                        </div>
                      </div>
                    </div>
                  }
                />
                <Tag
                  label="Vibe Coder"
                  popover={
                    <div className="flex items-start gap-3 px-1">
                      <div className="flex flex-col items-center gap-1">
                        <img src="/logo-Workbuddy.png" alt="WorkBuddy" loading="lazy" className="h-9 w-9 rounded-xl object-cover" />
                        <span className="text-[10px] text-muted-foreground">WorkBuddy</span>
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <img src="/logo-vscode.png" alt="VS Code" loading="lazy" className="h-9 w-9 rounded-xl object-cover" />
                        <span className="text-[10px] text-muted-foreground">VS Code</span>
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <img src="/logo-gemini.png" alt="Gemini" loading="lazy" className="h-9 w-9 rounded-xl object-cover" />
                        <span className="text-[10px] text-muted-foreground">Gemini</span>
                      </div>
                    </div>
                  }
                />
                <Tag
                  label="奶茶爱好者"
                  popover={
                    <div className="flex items-center gap-2 px-1">
                      <img src="/logo-一点点.webp" alt="一点点" loading="lazy" className="h-6 w-6 rounded-lg object-cover" />
                      <span className="text-sm text-foreground whitespace-nowrap">钻石点门人 💎</span>
                    </div>
                  }
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                🧋 摄入奶茶总量可绕公司十圈
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 作品展示区 */}
      <section className="max-w-3xl mx-auto px-4 md:px-6 pb-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm">✍️</span>
          <h2 className="text-sm font-medium text-muted-foreground tracking-wide">Doing</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {PROJECTS.map((project) => (
            <a
              key={project.title}
              href={project.url || undefined}
              target={project.url ? "_blank" : undefined}
              rel={project.url ? "noopener noreferrer" : undefined}
              className={`bg-card rounded-xl border p-4 shadow-xs flex flex-col gap-1.5 transition-colors ${
                project.url ? "hover:border-primary/30 hover:shadow-md cursor-pointer" : "cursor-default"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-semibold text-foreground">{project.title}</h3>
                {project.url && <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{project.description}</p>
            </a>
          ))}
        </div>
      </section>

      {/* Chatbot 聊天区 */}
      <section ref={chatbotSectionRef} className="max-w-3xl mx-auto px-4 md:px-6 pt-4 pb-12">
        <div className="bg-card rounded-xl border shadow-xs overflow-hidden flex flex-col">
          {/* 聊天头部 */}
          <div className="flex items-center gap-3 px-4 py-3 border-b bg-secondary/30">
            <div className="relative">
              <Avatar className="h-8 w-8">
                <AvatarImage src={AVATAR_URL} alt="Chatbot" />
                <AvatarFallback className="text-xs bg-primary/10 text-primary">
                  辜
                </AvatarFallback>
              </Avatar>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-green-500 ring-2 ring-card" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                雨晴的Chatbot
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {isStreaming ? "正在输入..." : "在线"}
              </p>
            </div>
            <Bot className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>

          {/* 聊天消息区 */}
          <div
            ref={scrollRef}
            className="min-h-[320px] max-h-[480px] overflow-y-auto p-4 space-y-4"
          >
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex gap-3 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <Avatar className="h-8 w-8 mt-0.5 shrink-0">
                      <AvatarImage src={AVATAR_URL} alt="Chatbot" />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        辜
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <div
                    className={`max-w-[80%] md:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "bg-secondary text-secondary-foreground rounded-bl-md"
                    }`}
                  >
                    {idx === 0 && msg.role === "assistant" ? (
                      <>
                        雨晴还在喝奶茶
                        <img
                          src="/emoji-smile.svg"
                          alt="smile"
                          className="inline-block ml-1 h-7 w-7 align-middle"
                        />
                        {"\n"}我是她的小助理，随便聊聊～
                      </>
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              ))}
              {isStreaming &&
                messages[messages.length - 1]?.role === "user" && (
                  <div className="flex gap-3 justify-start">
                    <Avatar className="h-8 w-8 mt-0.5 shrink-0">
                      <AvatarImage src={AVATAR_URL} alt="Chatbot" />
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
                    type="button"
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
                ref={inputRef}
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
                aria-label="向小助理提问"
                className="flex-1 bg-secondary/50 border-0 focus-visible:ring-1 focus-visible:ring-primary"
              />
              {isStreaming ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleAbort}
                  aria-label="中断回复"
                  className="shrink-0"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="icon"
                  onClick={() => handleSend(input)}
                  disabled={!input.trim()}
                  aria-label="发送"
                  className="shrink-0 bg-primary hover:bg-primary/90"
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 二维码弹窗 */}
      {qrCodeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wechat-qr-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setQrCodeOpen(false)}
        >
          <div
            className="relative bg-card rounded-2xl shadow-xl p-5 sm:p-6 w-full max-w-sm animate-in fade-in zoom-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrCodeOpen(false)}
              aria-label="关闭弹窗"
              className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-secondary transition-colors"
            >
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
            <div className="text-center">
              <p id="wechat-qr-title" className="text-base font-semibold text-foreground mb-4">扫码添加微信</p>
              <div className="mx-auto rounded-xl border overflow-hidden bg-white" style={{ maxWidth: 280 }}>
                <img
                  src={WECHAT_QR_URL}
                  alt="微信二维码"
                  className="w-full h-auto"
                  loading="lazy"
                />
              </div>
              <p className="text-sm text-muted-foreground mt-3">雨晴的WeChat</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Tag({ label, popover }: { label: string; popover?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  if (!popover) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium">
        {label}
      </span>
    );
  }

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center px-2.5 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium cursor-pointer"
      >
        {label}
      </button>
      {open && (
        <div className="absolute bottom-full left-0 mb-2 z-50">
          <div className="bg-card border rounded-xl shadow-lg p-3 min-w-[200px] whitespace-nowrap">
            {popover}
          </div>
          <div className="absolute -bottom-1.5 left-4 w-3 h-3 bg-card border-b border-r rotate-45" />
        </div>
      )}
    </span>
  );
}
