import { Business, Invoice } from "../types/agent";
import { firestoreService } from "./firestoreService";

export const tools = {
  search_businesses: async (category: string, location: string): Promise<Business[]> => {
    if (!category || !location) {
      throw new Error("Missing required parameters: category and location are needed to search for businesses.");
    }
    // Simulate API call for now, could use Google Maps in the future
    try {
      return [
        { name: `${category} 1`, category, location, address: `123 Main St, ${location}` },
        { name: `${category} 2`, category, location, address: `456 Oak Ave, ${location}` },
        { name: `${category} 3`, category, location, address: `789 Pine Rd, ${location}` },
      ];
    } catch (error) {
      throw new Error(`Failed to search for ${category} in ${location}. Please try again later.`);
    }
  },

  extract_contact_info: async (data: any): Promise<any> => {
    if (!data || !Array.isArray(data) || data.length === 0) {
      throw new Error("No business data provided to extract contact information from.");
    }
    return data.map((item: any) => ({
      ...item,
      phone: "(555) 012-3456",
      email: `contact@${item.name.toLowerCase().replace(/\s/g, "")}.com`,
    }));
  },

  generate_outreach_message: async (business_name: string, category: string): Promise<string> => {
    if (!business_name || !category) {
      throw new Error("Business name and category are required to generate an outreach message.");
    }
    return `Hi ${business_name}, we noticed you are a top-rated ${category} in the area. We'd love to help you automate your operations!`;
  },

  analyze_invoices: async (invoice_data: Invoice[]): Promise<any> => {
    if (!invoice_data || !Array.isArray(invoice_data)) {
      throw new Error("Invalid invoice data provided for analysis.");
    }
    const overdue = invoice_data.filter(i => i.status === "overdue");
    const pending = invoice_data.filter(i => i.status === "pending");
    return { overdue, pending, total_due: pending.reduce((sum, i) => sum + i.amount, 0) };
  },

  generate_payment_reminder: async (vendor_name: string, due_date: string, amount: number): Promise<string> => {
    if (!vendor_name || !due_date || amount === undefined) {
      throw new Error("Vendor name, due date, and amount are required to generate a payment reminder.");
    }
    return `Hi ${vendor_name}, this is a friendly reminder that your payment of $${amount} is due on ${due_date}.`;
  },

  save_to_database: async (type: "business" | "invoice", data: any): Promise<boolean> => {
    if (!type || !data) {
      throw new Error("Data type and content are required to save to the database.");
    }
    try {
      if (type === "business") {
        await firestoreService.saveBusiness(data);
      } else if (type === "invoice") {
        await firestoreService.saveInvoice(data);
      }
      return true;
    } catch (error: any) {
      throw new Error(`Database save failed: ${error.message || "Unknown error"}`);
    }
  },

  summarize_results: async (data: any): Promise<string> => {
    if (data === undefined || data === null) {
      throw new Error("No data provided to summarize.");
    }
    return `Successfully processed ${Array.isArray(data) ? data.length : 1} items.`;
  },
};
