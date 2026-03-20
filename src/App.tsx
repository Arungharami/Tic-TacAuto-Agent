import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Search, 
  Mail, 
  CreditCard, 
  FileText, 
  Send, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  Plus, 
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
  Settings,
  ChevronRight,
  User,
  LogOut,
  Moon,
  Sun,
  Database,
  BarChart3,
  Zap,
  LogIn,
  Trash2,
  ExternalLink
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { agentStep, getFastResponse, generateImage } from "./services/gemini";
import { tools } from "./services/tools";
import { AgentState, AgentResponse, Business, Invoice } from "./types/agent";
import ReactMarkdown from "react-markdown";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { auth } from "./firebase";
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut, User as FirebaseUser, signInAnonymously } from "firebase/auth";
import { firestoreService } from "./services/firestoreService";
import { ErrorBoundary } from "./components/ErrorBoundary";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function AppContent() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showSetupWarning, setShowSetupWarning] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "agent"; content: string; data?: any }[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [agentState, setAgentState] = useState<AgentState>({
    goal: "",
    steps: [],
    results: [],
    status: "in_progress",
  });
  const [activeTab, setActiveTab] = useState<"chat" | "dashboard" | "leads" | "payments" | "images" | "settings">("chat");
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Lead filtering and sorting state
  const [leadFilterCategory, setLeadFilterCategory] = useState<string>("all");
  const [leadFilterLocation, setLeadFilterLocation] = useState<string>("all");
  const [leadFilterOutreach, setLeadFilterOutreach] = useState<"all" | "sent" | "pending">("all");
  const [leadSortBy, setLeadSortBy] = useState<"name" | "category" | "location" | "date">("date");
  const [leadSortOrder, setLeadSortOrder] = useState<"asc" | "desc">("desc");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        setIsDemoMode(false);
      }
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user || isDemoMode) {
      loadData();
      if (!isDemoMode) firestoreService.testConnection();
      if (messages.length === 0) {
        const name = isDemoMode ? "Demo User" : (user.displayName || "Guest")?.split(" ")[0];
        setMessages([{ 
          role: "agent", 
          content: `Hello ${name}! I'm your high-performance Business Automation Agent. Ready to execute.` 
        }]);
      }
    }
  }, [user, isDemoMode]);

  const loadData = async () => {
    try {
      const b = await firestoreService.getBusinesses();
      const i = await firestoreService.getInvoices();
      if (b) setBusinesses(b as any);
      if (i) setInvoices(i as any);
    } catch (error) {
      console.error("Failed to load data", error);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setLoginError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login failed", error);
      if (error.code === 'auth/popup-blocked') {
        setLoginError("The login popup was blocked by your browser. Please allow popups for this site and try again.");
      } else if (error.code === 'auth/cancelled-popup-request') {
        setLoginError("A login request was already in progress. Please wait a moment and try again.");
      } else if (error.code === 'auth/popup-closed-by-user') {
        setLoginError("The login window was closed before completion. Please try again.");
      } else {
        setLoginError("An unexpected error occurred during login. Please try again.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGuestLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      await signInAnonymously(auth);
    } catch (error: any) {
      console.error("Guest login failed", error);
      if (error.code === 'auth/admin-restricted-operation') {
        setSetupError("Anonymous Authentication is disabled in your Firebase project. You can enable it in the console, or continue in Demo Mode.");
        setShowSetupWarning(true);
      } else {
        setLoginError("Guest login failed. Please try again or use Demo Mode.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDemoLogin = () => {
    setIsDemoMode(true);
    setIsAuthReady(true);
    setShowSetupWarning(false);
    setLoginError(null);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setIsDemoMode(false);
      setLoginError(null);
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const handleMarkOutreachSent = async (id: string, currentStatus: boolean) => {
    try {
      await firestoreService.updateBusiness(id, { outreachSent: !currentStatus });
      await loadData();
    } catch (error) {
      console.error("Failed to update outreach status", error);
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = input;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      const response: AgentResponse = await agentStep(agentState, userMessage);
      
      setAgentState(prev => ({
        ...prev,
        goal: response.goal,
        steps: response.steps,
        results: response.results,
        status: response.status,
      }));

      if (response.status === "error") {
        setMessages(prev => [...prev, { role: "agent", content: response.summary }]);
        setIsLoading(false);
        return;
      }

      if (response.next_action) {
        const { tool, args } = response.next_action;
        const toolFunc = (tools as any)[tool];
        if (toolFunc) {
          try {
            const result = await toolFunc(...Object.values(args));
            
            setAgentState(prev => ({
              ...prev,
              results: [...prev.results, { tool, result }],
            }));

            // Refresh data if tool might have modified the database
            if (tool === "save_to_database") {
              await loadData();
            }
            
            const summary = await getFastResponse(
              `Executed ${tool}. Result: ${JSON.stringify(result)}. Summarize concisely.`,
              "You are a concise business agent."
            );
            setMessages(prev => [...prev, { role: "agent", content: summary, data: result }]);
          } catch (toolError: any) {
            console.error(`Tool execution failed: ${tool}`, toolError);
            setMessages(prev => [...prev, { 
              role: "agent", 
              content: `I tried to run the tool "${tool}" but it failed: ${toolError.message || "Unknown error"}. How would you like to proceed?` 
            }]);
          }
        } else {
          setMessages(prev => [...prev, { 
            role: "agent", 
            content: `I wanted to use the tool "${tool}" but I couldn't find it. I'll try another way.` 
          }]);
        }
      } else {
        setMessages(prev => [...prev, { role: "agent", content: response.summary }]);
      }

      // Save task history
      await firestoreService.saveTask({
        goal: response.goal,
        status: response.status,
        steps: response.steps,
        results: response.results,
      });

    } catch (error) {
      console.error("Agent execution failed", error);
      setMessages(prev => [...prev, { role: "agent", content: "I encountered an error while processing your request." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateImage = async (prompt: string) => {
    setIsGeneratingImage(true);
    try {
      const url = await generateImage(prompt);
      setGeneratedImage(url);
    } catch (error) {
      console.error("Image generation failed", error);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const filteredBusinesses = businesses
    .filter((b) => {
      const categoryMatch = leadFilterCategory === "all" || b.category === leadFilterCategory;
      const locationMatch = leadFilterLocation === "all" || b.location === leadFilterLocation;
      const outreachMatch = 
        leadFilterOutreach === "all" || 
        (leadFilterOutreach === "sent" && b.outreachSent) || 
        (leadFilterOutreach === "pending" && !b.outreachSent);
      return categoryMatch && locationMatch && outreachMatch;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (leadSortBy === "name") comparison = a.name.localeCompare(b.name);
      else if (leadSortBy === "category") comparison = a.category.localeCompare(b.category);
      else if (leadSortBy === "location") comparison = a.location.localeCompare(b.location);
      else if (leadSortBy === "date") {
        const dateA = a.createdAt?.seconds ? new Date(a.createdAt.seconds * 1000) : new Date(a.createdAt || 0);
        const dateB = b.createdAt?.seconds ? new Date(b.createdAt.seconds * 1000) : new Date(b.createdAt || 0);
        comparison = dateA.getTime() - dateB.getTime();
      }
      return leadSortOrder === "asc" ? comparison : -comparison;
    });

  const uniqueCategories = Array.from(new Set(businesses.map(b => b.category)));
  const uniqueLocations = Array.from(new Set(businesses.map(b => b.location)));

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!user && !isDemoMode) {
    return (
      <div className={cn("min-h-screen flex items-center justify-center p-6", isDarkMode ? "bg-[#0A0A0A]" : "bg-gray-50")}>
        <div className={cn("max-w-md w-full rounded-3xl p-8 text-center space-y-8 shadow-2xl", isDarkMode ? "bg-white/5 border border-white/10" : "bg-white border border-gray-200")}>
          <div className="w-20 h-20 bg-emerald-500 rounded-3xl flex items-center justify-center shadow-lg shadow-emerald-500/20 mx-auto">
            <Zap className="text-white w-10 h-10" />
          </div>
          <div>
            <h2 className="text-3xl font-bold tracking-tight mb-2">BizAuto Agent</h2>
            <p className="text-sm opacity-60">Your advanced Business Automation partner. Sign in to start automating your operations.</p>
          </div>
          
          {loginError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-medium flex items-center gap-2 animate-shake">
              <AlertCircle size={14} />
              <span>{loginError}</span>
            </div>
          )}

          <div className="space-y-3">
            <button 
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="w-full py-4 bg-emerald-500 text-white rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-emerald-600 transition-all transform hover:scale-[1.02] disabled:opacity-50 disabled:scale-100"
            >
              {isLoggingIn ? <Loader2 size={20} className="animate-spin" /> : <LogIn size={20} />}
              <span>{isLoggingIn ? "Signing in..." : "Sign in with Google"}</span>
            </button>
            <button 
              onClick={handleGuestLogin}
              disabled={isLoggingIn}
              className={cn(
                "w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all transform hover:scale-[1.02] border disabled:opacity-50 disabled:scale-100",
                isDarkMode ? "bg-white/5 border-white/10 text-white hover:bg-white/10" : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
              )}
            >
              <User size={20} />
              <span>Continue as Guest</span>
            </button>
            <button 
              onClick={handleDemoLogin}
              className={cn(
                "w-full py-2 text-xs opacity-40 hover:opacity-100 transition-opacity font-bold uppercase tracking-widest"
              )}
            >
              Try Demo Mode
            </button>
          </div>
          <p className="text-[10px] uppercase tracking-widest opacity-40 font-bold">Secure Enterprise Authentication</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("min-h-screen flex flex-col", isDarkMode ? "bg-[#0A0A0A] text-white" : "bg-gray-50 text-gray-900")}>
      {/* Header */}
      <header className={cn("h-16 border-b flex items-center justify-between px-6 sticky top-0 z-50", isDarkMode ? "bg-[#0A0A0A] border-white/10" : "bg-white border-gray-200")}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Zap className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight">BizAuto Agent</h1>
            <p className="text-[10px] uppercase tracking-widest opacity-50 font-semibold">Business Operations Support</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {isDemoMode && (
            <div className="hidden lg:flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Demo Mode</span>
            </div>
          )}
          <button 
            onClick={() => setMessages([])}
            className={cn("p-2 rounded-lg transition-colors", isDarkMode ? "hover:bg-white/5 text-white/60" : "hover:bg-gray-100 text-gray-600")}
            title="Clear Chat"
          >
            <Trash2 size={20} />
          </button>
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={cn("p-2 rounded-lg transition-colors", isDarkMode ? "hover:bg-white/5 text-white/60" : "hover:bg-gray-100 text-gray-600")}
          >
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <div className="h-8 w-px bg-white/10" />
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium">{isDemoMode ? "Demo User" : (user?.displayName || "Guest User")}</p>
              <p className="text-[10px] opacity-50">{isDemoMode ? "Demo Session" : (user?.email || "Anonymous Session")}</p>
            </div>
            {(!isDemoMode && user?.photoURL) ? (
              <img src={user.photoURL} alt="Profile" className="w-10 h-10 rounded-full border-2 border-white/10" referrerPolicy="no-referrer" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500 border-2 border-white/10">
                <User size={20} />
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className={cn("w-64 border-r flex flex-col hidden md:flex", isDarkMode ? "bg-[#0A0A0A] border-white/10" : "bg-white border-gray-200")}>
          <nav className="p-4 space-y-2 flex-1">
            <NavItem 
              icon={<LayoutDashboard size={20} />} 
              label="Dashboard" 
              active={activeTab === "dashboard"} 
              onClick={() => setActiveTab("dashboard")}
              isDarkMode={isDarkMode}
            />
            <NavItem 
              icon={<MessageSquare size={20} />} 
              label="Agent Chat" 
              active={activeTab === "chat"} 
              onClick={() => setActiveTab("chat")}
              isDarkMode={isDarkMode}
            />
            <div className="py-4 px-2">
              <p className="text-[10px] uppercase tracking-widest opacity-50 font-bold mb-2">Automation Tools</p>
              <div className="space-y-1">
                <NavItem 
                  icon={<Search size={18} />} 
                  label="Lead Generation" 
                  active={activeTab === "leads"} 
                  onClick={() => setActiveTab("leads")}
                  isDarkMode={isDarkMode}
                  small
                />
                <NavItem 
                  icon={<CreditCard size={18} />} 
                  label="Vendor Payments" 
                  active={activeTab === "payments"} 
                  onClick={() => setActiveTab("payments")}
                  isDarkMode={isDarkMode}
                  small
                />
                <NavItem 
                  icon={<ImageIcon size={18} />} 
                  label="Image Studio" 
                  active={activeTab === "images"} 
                  onClick={() => setActiveTab("images")}
                  isDarkMode={isDarkMode}
                  small
                />
                <NavItem 
                  icon={<Settings size={18} />} 
                  label="Settings" 
                  active={activeTab === "settings"} 
                  onClick={() => setActiveTab("settings")}
                  isDarkMode={isDarkMode}
                  small
                />
              </div>
            </div>
          </nav>

          <div className="p-4 border-t border-white/10">
            <button 
              onClick={handleLogout}
              className="flex items-center gap-3 text-sm opacity-50 hover:opacity-100 transition-opacity w-full p-2"
            >
              <LogOut size={18} />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto relative">
          <AnimatePresence mode="wait">
            {activeTab === "chat" && (
              <motion.div 
                key="chat"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="h-full flex flex-col"
              >
                <div className="flex-1 p-6 space-y-6 overflow-y-auto">
                  {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-6">
                      <div className="w-20 h-20 bg-emerald-500/10 rounded-3xl flex items-center justify-center text-emerald-500">
                        <Zap size={40} />
                      </div>
                      <div>
                        <h2 className="text-2xl font-bold mb-2">How can I help you, {(user.displayName || "Guest")?.split(" ")[0]}?</h2>
                        <p className="text-sm opacity-60">I'm your Business Automation Agent. I can find leads, manage payments, and handle outreach for your retail business.</p>
                      </div>
                      <div className="grid grid-cols-1 gap-3 w-full">
                        <SuggestionCard 
                          icon={<Search size={18} />} 
                          text="Find 10 liquor stores in Los Angeles" 
                          onClick={() => setInput("Find 10 liquor stores in Los Angeles")}
                          isDarkMode={isDarkMode}
                        />
                        <SuggestionCard 
                          icon={<CreditCard size={18} />} 
                          text="Show overdue invoices and reminders" 
                          onClick={() => setInput("Show overdue invoices and reminders")}
                          isDarkMode={isDarkMode}
                        />
                        <SuggestionCard 
                          icon={<Mail size={18} />} 
                          text="Generate outreach messages for new leads" 
                          onClick={() => setInput("Generate outreach messages for new leads")}
                          isDarkMode={isDarkMode}
                        />
                      </div>
                    </div>
                  )}

                  {messages.map((msg, i) => (
                    <div key={i} className={cn("flex gap-4", msg.role === "user" ? "justify-end" : "justify-start")}>
                      {msg.role === "agent" && (
                        <div className="w-8 h-8 rounded-lg bg-emerald-500 flex-shrink-0 flex items-center justify-center">
                          <Zap size={16} className="text-white" />
                        </div>
                      )}
                      <div className={cn(
                        "max-w-[80%] rounded-2xl p-4 shadow-sm",
                        msg.role === "user" 
                          ? "bg-emerald-500 text-white rounded-tr-none" 
                          : isDarkMode ? "bg-white/5 border border-white/10 rounded-tl-none" : "bg-white border border-gray-200 rounded-tl-none"
                      )}>
                        <div className="prose prose-invert prose-sm max-w-none">
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>
                        {msg.data && (
                          <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                            <p className="text-[10px] uppercase tracking-widest opacity-50 font-bold">Action Results</p>
                            <pre className="text-[10px] bg-black/30 p-2 rounded overflow-x-auto">
                              {JSON.stringify(msg.data, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex gap-4 justify-start">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500 flex-shrink-0 flex items-center justify-center">
                        <Loader2 size={16} className="text-white animate-spin" />
                      </div>
                      <div className={cn(
                        "rounded-2xl p-4 shadow-sm rounded-tl-none",
                        isDarkMode ? "bg-white/5 border border-white/10" : "bg-white border border-gray-200"
                      )}>
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className={cn("p-6 border-t", isDarkMode ? "bg-[#0A0A0A] border-white/10" : "bg-white border-gray-200")}>
                  <div className="max-w-4xl mx-auto relative">
                    <input 
                      type="text" 
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSend()}
                      placeholder="Type a command or ask a question..."
                      className={cn(
                        "w-full pl-4 pr-12 py-4 rounded-2xl border transition-all focus:ring-2 focus:ring-emerald-500/20 outline-none",
                        isDarkMode ? "bg-white/5 border-white/10 text-white" : "bg-gray-100 border-gray-200 text-gray-900"
                      )}
                    />
                    <button 
                      onClick={handleSend}
                      disabled={isLoading || !input.trim()}
                      className="absolute right-2 top-2 bottom-2 w-10 bg-emerald-500 text-white rounded-xl flex items-center justify-center hover:bg-emerald-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Send size={18} />
                    </button>
                  </div>
                  <p className="text-[10px] text-center mt-3 opacity-40 uppercase tracking-widest font-bold">
                    Powered by Gemini 3.1 Pro & Flash Lite
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === "images" && (
              <motion.div 
                key="images"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="h-full p-8 flex flex-col items-center"
              >
                <div className="max-w-2xl w-full space-y-8">
                  <div className="text-center space-y-2">
                    <h2 className="text-3xl font-bold tracking-tight">Nano Banana 2</h2>
                    <p className="opacity-60">AI-powered image generation for your marketing and outreach.</p>
                  </div>

                  <div className={cn(
                    "aspect-square w-full rounded-3xl border-2 border-dashed flex items-center justify-center relative overflow-hidden",
                    isDarkMode ? "bg-white/5 border-white/10" : "bg-gray-100 border-gray-300"
                  )}>
                    {isGeneratingImage ? (
                      <div className="flex flex-col items-center gap-4">
                        <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
                        <p className="text-sm font-medium animate-pulse">Generating your masterpiece...</p>
                      </div>
                    ) : generatedImage ? (
                      <img src={generatedImage} alt="Generated" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-center space-y-4">
                        <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500 mx-auto">
                          <ImageIcon size={32} />
                        </div>
                        <p className="text-sm opacity-50">Your generated image will appear here</p>
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <input 
                      type="text" 
                      placeholder="Describe the image you want to create..."
                      className={cn(
                        "w-full pl-4 pr-32 py-4 rounded-2xl border transition-all focus:ring-2 focus:ring-emerald-500/20 outline-none",
                        isDarkMode ? "bg-white/5 border-white/10 text-white" : "bg-gray-100 border-gray-200 text-gray-900"
                      )}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleGenerateImage((e.target as HTMLInputElement).value);
                      }}
                    />
                    <button 
                      onClick={(e) => {
                        const input = (e.currentTarget.previousSibling as HTMLInputElement).value;
                        handleGenerateImage(input);
                      }}
                      disabled={isGeneratingImage}
                      className="absolute right-2 top-2 bottom-2 px-6 bg-emerald-500 text-white rounded-xl font-bold text-sm hover:bg-emerald-600 transition-colors disabled:opacity-50"
                    >
                      Generate
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "leads" && (
              <motion.div 
                key="leads"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-8 space-y-8"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-bold tracking-tight">Lead Generation</h2>
                    <p className="opacity-60">Manage your potential business leads.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className={cn("flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
                      <span className="opacity-50">Sort:</span>
                      <select 
                        value={leadSortBy} 
                        onChange={(e) => setLeadSortBy(e.target.value as any)}
                        className="bg-transparent border-none focus:ring-0 cursor-pointer"
                      >
                        <option value="date">Date</option>
                        <option value="name">Name</option>
                        <option value="category">Category</option>
                        <option value="location">Location</option>
                      </select>
                      <button 
                        onClick={() => setLeadSortOrder(leadSortOrder === "asc" ? "desc" : "asc")}
                        className="p-1 hover:bg-white/10 rounded"
                      >
                        {leadSortOrder === "asc" ? "↑" : "↓"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest opacity-50 font-bold ml-1">Category</p>
                    <select 
                      value={leadFilterCategory} 
                      onChange={(e) => setLeadFilterCategory(e.target.value)}
                      className={cn("px-4 py-2 rounded-xl border text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}
                    >
                      <option value="all">All Categories</option>
                      {uniqueCategories.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest opacity-50 font-bold ml-1">Location</p>
                    <select 
                      value={leadFilterLocation} 
                      onChange={(e) => setLeadFilterLocation(e.target.value)}
                      className={cn("px-4 py-2 rounded-xl border text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}
                    >
                      <option value="all">All Locations</option>
                      {uniqueLocations.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest opacity-50 font-bold ml-1">Outreach</p>
                    <select 
                      value={leadFilterOutreach} 
                      onChange={(e) => setLeadFilterOutreach(e.target.value as any)}
                      className={cn("px-4 py-2 rounded-xl border text-sm font-medium focus:ring-2 focus:ring-emerald-500 outline-none", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}
                    >
                      <option value="all">All Status</option>
                      <option value="sent">Sent</option>
                      <option value="pending">Pending</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {filteredBusinesses.length === 0 ? (
                    <div className={cn("rounded-3xl p-12 text-center border border-dashed", isDarkMode ? "bg-white/5 border-white/10" : "bg-gray-50 border-gray-200")}>
                      <Search size={48} className="mx-auto mb-4 opacity-20" />
                      <p className="opacity-50">No leads match your filters.</p>
                    </div>
                  ) : (
                    filteredBusinesses.map((b, i) => (
                      <div key={i} className={cn("rounded-2xl p-6 border flex items-center justify-between", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
                        <div className="flex items-center gap-4">
                          <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", b.outreachSent ? "bg-emerald-500/10 text-emerald-500" : "bg-blue-500/10 text-blue-500")}>
                            {b.outreachSent ? <CheckCircle size={24} /> : <Search size={24} />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-lg">{b.name}</h3>
                              {b.outreachSent && (
                                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-[10px] font-bold uppercase tracking-wider rounded-full">
                                  Sent
                                </span>
                              )}
                            </div>
                            <p className="text-sm opacity-60">{b.category} • {b.location}</p>
                            <p className="text-xs opacity-40">{b.address}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => b.id && handleMarkOutreachSent(b.id, !!b.outreachSent)}
                            title={b.outreachSent ? "Mark as Pending" : "Mark as Sent"}
                            className={cn(
                              "p-2 rounded-lg transition-colors",
                              b.outreachSent 
                                ? "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20" 
                                : "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20"
                            )}
                          >
                            {b.outreachSent ? <CheckCircle size={18} /> : <Mail size={18} />}
                          </button>
                          <button className="p-2 rounded-lg bg-white/5 text-white/40 hover:text-white transition-colors">
                            <ExternalLink size={18} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === "dashboard" && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-8 space-y-8"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-3xl font-bold tracking-tight">Operations Overview</h2>
                    <p className="opacity-60">Real-time stats for your business automation.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <StatCard icon={<Search className="text-blue-500" />} label="Total Leads" value={businesses.length.toString()} change="+12% this week" isDarkMode={isDarkMode} />
                  <StatCard icon={<Mail className="text-purple-500" />} label="Outreach Sent" value="452" change="+5% this week" isDarkMode={isDarkMode} />
                  <StatCard icon={<CreditCard className="text-emerald-500" />} label="Pending Payments" value={`$${invoices.reduce((sum, i) => sum + i.amount, 0)}`} change="-2% this week" isDarkMode={isDarkMode} />
                  <StatCard icon={<BarChart3 className="text-orange-500" />} label="Conversion Rate" value="8.4%" change="+1.2% this week" isDarkMode={isDarkMode} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className={cn("lg:col-span-2 rounded-3xl p-6 border", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-bold text-lg">Lead Generation Performance</h3>
                      <div className="flex items-center gap-4 text-xs">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-emerald-500" />
                          <span className="opacity-60">Leads Found</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-blue-500" />
                          <span className="opacity-60">Outreach Sent</span>
                        </div>
                      </div>
                    </div>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={[
                          { name: 'Mon', leads: 40, outreach: 24 },
                          { name: 'Tue', leads: 30, outreach: 13 },
                          { name: 'Wed', leads: 20, outreach: 98 },
                          { name: 'Thu', leads: 27, outreach: 39 },
                          { name: 'Fri', leads: 18, outreach: 48 },
                          { name: 'Sat', leads: 23, outreach: 38 },
                          { name: 'Sun', leads: 34, outreach: 43 },
                        ]}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDarkMode ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} />
                          <XAxis 
                            dataKey="name" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: isDarkMode ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)', fontSize: 12 }}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: isDarkMode ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)', fontSize: 12 }}
                          />
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: isDarkMode ? '#1A1A1A' : '#FFFFFF', 
                              border: 'none', 
                              borderRadius: '12px',
                              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                            }}
                            itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                          />
                          <Bar dataKey="leads" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                          <Bar dataKey="outreach" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={20} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className={cn("rounded-3xl p-6 border flex flex-col", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
                    <h3 className="font-bold text-lg mb-6">Agent Status</h3>
                    <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                      <div className="relative">
                        <div className="w-32 h-32 rounded-full border-4 border-emerald-500/20 flex items-center justify-center">
                          <div className="w-24 h-24 rounded-full border-4 border-emerald-500 flex items-center justify-center animate-pulse">
                            <Zap size={32} className="text-emerald-500" />
                          </div>
                        </div>
                        <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-emerald-500 rounded-full border-4 border-[#0A0A0A] flex items-center justify-center">
                          <CheckCircle size={16} className="text-white" />
                        </div>
                      </div>
                      <div>
                        <p className="font-bold text-xl">Agent Active</p>
                        <p className="text-sm opacity-50">Monitoring 4 workflows</p>
                      </div>
                      <div className="w-full pt-6 space-y-3">
                        <StatusRow label="Lead Gen" status="Active" isDarkMode={isDarkMode} />
                        <StatusRow label="Payments" status="Idle" isDarkMode={isDarkMode} />
                        <StatusRow label="Outreach" status="Active" isDarkMode={isDarkMode} />
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "settings" && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-8 space-y-8 max-w-2xl mx-auto"
              >
                <div>
                  <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
                  <p className="opacity-60">Configure your automation preferences.</p>
                </div>

                <div className="space-y-6">
                  <div className={cn("p-6 rounded-3xl border", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
                    <h3 className="font-bold text-lg mb-4">Appearance</h3>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Dark Mode</p>
                        <p className="text-xs opacity-50">Toggle between light and dark themes.</p>
                      </div>
                      <button 
                        onClick={() => setIsDarkMode(!isDarkMode)}
                        className={cn(
                          "w-12 h-6 rounded-full relative transition-colors",
                          isDarkMode ? "bg-emerald-500" : "bg-gray-300"
                        )}
                      >
                        <div className={cn(
                          "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                          isDarkMode ? "right-1" : "left-1"
                        )} />
                      </button>
                    </div>
                  </div>

                  <div className={cn("p-6 rounded-3xl border", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
                    <h3 className="font-bold text-lg mb-4">Agent Behavior</h3>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">Auto-Execute Tools</p>
                          <p className="text-xs opacity-50">Allow agent to run tools without confirmation.</p>
                        </div>
                        <div className="w-12 h-6 bg-emerald-500 rounded-full relative">
                          <div className="absolute top-1 right-1 w-4 h-4 bg-white rounded-full" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">Verbose Logging</p>
                          <p className="text-xs opacity-50">Show detailed agent reasoning in chat.</p>
                        </div>
                        <div className="w-12 h-6 bg-gray-300 rounded-full relative">
                          <div className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={cn("p-6 rounded-3xl border", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
                    <h3 className="font-bold text-lg mb-4">Account</h3>
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                        <User size={24} />
                      </div>
                      <div>
                        <p className="font-bold">{isDemoMode ? "Demo User" : (user?.displayName || "Guest User")}</p>
                        <p className="text-xs opacity-50">{isDemoMode ? "demo@example.com" : (user?.email || "guest@example.com")}</p>
                      </div>
                    </div>
                    <button 
                      onClick={handleLogout}
                      className="w-full py-3 bg-red-500/10 text-red-500 rounded-xl font-bold hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2"
                    >
                      <LogOut size={18} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Firebase Setup Warning Modal */}
      <AnimatePresence>
        {showSetupWarning && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={cn(
                "max-w-md w-full rounded-3xl p-8 shadow-2xl border",
                isDarkMode ? "bg-[#0A0A0A] border-white/10" : "bg-white border-gray-200"
              )}
            >
              <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center text-red-500 mb-6">
                <AlertCircle size={32} />
              </div>
              <h3 className="text-2xl font-bold mb-2">Firebase Setup Required</h3>
              <p className="opacity-60 mb-6 text-sm leading-relaxed">
                {setupError}
                <br /><br />
                To fix this, please enable **Anonymous Authentication** in your Firebase Console:
                <br />
                <span className="font-mono text-[10px] bg-emerald-500/10 text-emerald-500 p-1 rounded mt-2 inline-block">
                  Authentication &gt; Sign-in method &gt; Anonymous
                </span>
              </p>
              <div className="flex flex-col gap-3">
                <button 
                  onClick={handleDemoLogin}
                  className="w-full py-3 bg-emerald-500 text-white rounded-xl font-bold text-center hover:bg-emerald-600 transition-colors"
                >
                  Continue in Demo Mode
                </button>
                <a 
                  href="https://console.firebase.google.com/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className={cn(
                    "w-full py-3 rounded-xl font-bold text-center transition-colors",
                    isDarkMode ? "bg-white/5 hover:bg-white/10" : "bg-gray-100 hover:bg-gray-200"
                  )}
                >
                  Configure Firebase
                </a>
                <button 
                  onClick={() => setShowSetupWarning(false)}
                  className="w-full py-2 text-xs opacity-50 hover:opacity-100 transition-opacity"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

function NavItem({ icon, label, active, onClick, isDarkMode, small = false }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void, isDarkMode: boolean, small?: boolean }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 w-full rounded-xl transition-all",
        small ? "px-3 py-2 text-sm" : "px-4 py-3",
        active 
          ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" 
          : isDarkMode ? "text-white/60 hover:text-white hover:bg-white/5" : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
      )}
    >
      {icon}
      <span className="font-medium">{label}</span>
      {active && <ChevronRight size={16} className="ml-auto" />}
    </button>
  );
}

function SuggestionCard({ icon, text, onClick, isDarkMode }: { icon: React.ReactNode, text: string, onClick: () => void, isDarkMode: boolean }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 p-4 rounded-xl border text-left transition-all hover:scale-[1.02]",
        isDarkMode ? "bg-white/5 border-white/10 hover:bg-white/10" : "bg-white border-gray-200 hover:bg-gray-50"
      )}
    >
      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500">
        {icon}
      </div>
      <span className="text-sm font-medium">{text}</span>
    </button>
  );
}

function StatCard({ icon, label, value, change, isDarkMode }: { icon: React.ReactNode, label: string, value: string, change: string, isDarkMode: boolean }) {
  return (
    <div className={cn("p-6 rounded-3xl border", isDarkMode ? "bg-white/5 border-white/10" : "bg-white border-gray-200")}>
      <div className="flex items-center justify-between mb-4">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
          {icon}
        </div>
        <span className={cn("text-[10px] font-bold px-2 py-1 rounded-full", change.startsWith("+") ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500")}>
          {change}
        </span>
      </div>
      <p className="text-sm opacity-50 font-medium">{label}</p>
      <p className="text-2xl font-bold tracking-tight">{value}</p>
    </div>
  );
}

function ActivityItem({ icon, title, desc, time, isDarkMode }: { icon: React.ReactNode, title: string, desc: string, time: string, isDarkMode: boolean }) {
  return (
    <div className="flex items-center gap-4">
      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", isDarkMode ? "bg-white/5 text-white/60" : "bg-gray-100 text-gray-400")}>
        {icon}
      </div>
      <div className="flex-1">
        <p className="text-sm font-bold">{title}</p>
        <p className="text-xs opacity-50">{desc}</p>
      </div>
      <p className="text-[10px] opacity-40 font-bold uppercase">{time}</p>
    </div>
  );
}

function StatusRow({ label, status, isDarkMode }: { label: string, status: string, isDarkMode: boolean }) {
  return (
    <div className="flex items-center justify-between w-full">
      <span className="text-sm opacity-60">{label}</span>
      <div className="flex items-center gap-2">
        <div className={cn("w-2 h-2 rounded-full", status === "Active" ? "bg-emerald-500" : "bg-gray-500")} />
        <span className="text-xs font-bold">{status}</span>
      </div>
    </div>
  );
}
