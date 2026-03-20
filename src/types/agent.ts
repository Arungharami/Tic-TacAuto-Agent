export interface AgentState {
  goal: string;
  steps: string[];
  results: any[];
  status: string;
}

export interface AgentResponse {
  status: "success" | "in_progress" | "error";
  goal: string;
  steps: string[];
  results: any[];
  summary: string;
  next_action?: {
    tool: string;
    args: any;
  } | null;
}

export interface Business {
  id?: string;
  name: string;
  category: string;
  location: string;
  phone?: string;
  email?: string;
  address?: string;
  outreachSent?: boolean;
  createdAt?: any;
}

export interface Invoice {
  vendor: string;
  amount: number;
  dueDate: string;
  status: "paid" | "overdue" | "pending";
}
