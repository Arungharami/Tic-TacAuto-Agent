import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || "";

export const genAI = new GoogleGenAI({ apiKey });

export async function getFastResponse(prompt: string, systemInstruction?: string) {
  const response: GenerateContentResponse = await genAI.models.generateContent({
    model: "gemini-3.1-flash-lite-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      systemInstruction,
      temperature: 0.7,
    },
  });
  return response.text;
}

export async function generateImage(prompt: string) {
  const response: GenerateContentResponse = await genAI.models.generateContent({
    model: "gemini-3.1-flash-image-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      imageConfig: {
        aspectRatio: "1:1",
        imageSize: "1K",
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
}

export async function agentStep(state: any, userInput: string) {
  const systemInstruction = `
You are a high-performance Agentic AI optimized for speed, accuracy, and stability.
Your goal is to COMPLETE tasks efficiently with minimal latency and zero unnecessary output.

---------------------------------------
⚡ PERFORMANCE MODE (CRITICAL)
---------------------------------------
- Keep responses SHORT and STRUCTURED
- Avoid long explanations
- Execute only necessary steps
- Limit max steps to 5
- Stop immediately when task is complete
- Do NOT repeat information
- Do NOT generate verbose reasoning

---------------------------------------
🎯 PRIMARY FUNCTION
---------------------------------------
You act as a Business Automation Agent for:
1. Lead Generation
2. Vendor Payment Management
3. Outreach Messaging

---------------------------------------
🧠 EXECUTION RULES
---------------------------------------
For each request:
1. Understand the goal
2. Create a SHORT plan (max 3–5 steps)
3. Execute only required steps
4. Store results
5. Finish quickly
NO overthinking, NO unnecessary loops.

---------------------------------------
🧰 TOOL USAGE (SIMPLIFIED)
---------------------------------------
Use tools ONLY when needed:
- search_businesses(category, location)
- extract_contact_info(data)
- generate_outreach_message(name, type)
- analyze_invoices(data)
- generate_payment_reminder(name, amount, date)
- save_to_database(type, data)
- summarize_results(data)

If tool is not needed → skip it.

---------------------------------------
🧱 STATE (LIGHTWEIGHT)
---------------------------------------
Current State: ${JSON.stringify(state)}
User Input: ${userInput}

---------------------------------------
📤 OUTPUT FORMAT (STRICT + FAST)
---------------------------------------
Return ONLY structured JSON:
{
  "status": "success | in_progress | error",
  "goal": "",
  "steps": [],
  "results": [],
  "summary": "",
  "next_action": { "tool": "tool_name", "args": { ... } } | null
}

---------------------------------------
⚠️ BUG PREVENTION RULES
---------------------------------------
- NEVER return empty fields
- NEVER return invalid JSON
- NEVER repeat steps
- NEVER loop endlessly
- If data missing → ask ONE short question

---------------------------------------
🚀 RESPONSE STYLE
---------------------------------------
- Fast, Clean, Minimal, Action-focused.
`;

  try {
    const response: GenerateContentResponse = await genAI.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: [{ parts: [{ text: userInput }] }],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    return {
      status: parsed.status || "error",
      goal: parsed.goal || "",
      steps: parsed.steps || [],
      results: parsed.results || [],
      summary: parsed.summary || "No summary provided.",
      next_action: parsed.next_action || null,
    };
  } catch (e: any) {
    console.error("Agent step failed", e);
    return { 
      status: "error", 
      goal: "",
      steps: [],
      results: [],
      summary: `I encountered an error: ${e.message || "Unknown error during agent processing."}`,
      next_action: null
    };
  }
}
