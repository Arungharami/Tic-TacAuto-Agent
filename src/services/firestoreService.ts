import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  serverTimestamp,
  doc,
  getDocFromServer
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { Business, Invoice } from "../types/agent";

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const firestoreService = {
  saveBusiness: async (business: Business) => {
    if (!auth.currentUser) {
      console.log("Demo Mode: Skipping Firestore save for business", business);
      return { id: "demo-" + Math.random().toString(36).substr(2, 9) };
    }
    const path = "businesses";
    try {
      return await addDoc(collection(db, path), {
        ...business,
        uid: auth.currentUser?.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  getBusinesses: async () => {
    if (!auth.currentUser) {
      return [
        { id: "demo-1", name: "Smoke Shop LA", category: "Retail", location: "Los Angeles, CA", outreachSent: true, createdAt: new Date() },
        { id: "demo-2", name: "Liquor Store NYC", category: "Retail", location: "New York, NY", outreachSent: false, createdAt: new Date() },
      ];
    }
    const path = "businesses";
    try {
      const q = query(collection(db, path), where("uid", "==", auth.currentUser?.uid), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  updateBusiness: async (id: string, data: Partial<Business>) => {
    if (!auth.currentUser) {
      console.log("Demo Mode: Skipping Firestore update for business", id, data);
      return;
    }
    const path = `businesses/${id}`;
    try {
      const { updateDoc } = await import("firebase/firestore");
      await updateDoc(doc(db, "businesses", id), {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  saveInvoice: async (invoice: Invoice) => {
    if (!auth.currentUser) {
      console.log("Demo Mode: Skipping Firestore save for invoice", invoice);
      return { id: "demo-" + Math.random().toString(36).substr(2, 9) };
    }
    const path = "invoices";
    try {
      return await addDoc(collection(db, path), {
        ...invoice,
        uid: auth.currentUser?.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  getInvoices: async () => {
    if (!auth.currentUser) {
      return [
        { id: "demo-inv-1", vendor: "ABC Wholesale", amount: 1200, dueDate: new Date(Date.now() + 86400000 * 5), status: "pending", createdAt: new Date() },
        { id: "demo-inv-2", vendor: "Global Supplies", amount: 450, dueDate: new Date(Date.now() - 86400000 * 2), status: "overdue", createdAt: new Date() },
      ];
    }
    const path = "invoices";
    try {
      const q = query(collection(db, path), where("uid", "==", auth.currentUser?.uid), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  saveTask: async (task: any) => {
    if (!auth.currentUser) {
      console.log("Demo Mode: Skipping Firestore save for task", task);
      return { id: "demo-" + Math.random().toString(36).substr(2, 9) };
    }
    const path = "tasks";
    try {
      return await addDoc(collection(db, path), {
        ...task,
        uid: auth.currentUser?.uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  testConnection: async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      console.log("Firestore connection successful");
    } catch (error) {
      if(error instanceof Error && error.message.includes('the client is offline')) {
        console.error("Please check your Firebase configuration.");
      }
    }
  }
};
