import { db, auth } from '../firebaseConfig';
import { 
    collection, 
    addDoc, 
    onSnapshot, 
    deleteDoc, 
    doc, 
    updateDoc, 
    setDoc,
    query, 
    orderBy, 
    getDocs, 
    where,
    serverTimestamp,
    Timestamp,
    getDocFromServer
} from "firebase/firestore";
import { Incident, PEPProfile } from '../types';

// Collection References
const INCIDENTS_COL = 'incidents';
const PEP_PROFILES_COL = 'pep_profiles';
const CHATS_COL = 'chats';
const USERS_COL = 'users';
const SITREPS_COL = 'sitreps';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Connection Test
 */
export async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firestore connection verified.");
  } catch (error) {
    if(error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration. Client is offline.");
    } else {
        console.warn("Initial connection test result:", error);
    }
  }
}

/**
 * Chat Persistence
 */
export const saveChatMessage = async (userId: string, role: 'user' | 'model', text: string) => {
    if (!db) return;
    try {
        await addDoc(collection(db, CHATS_COL), {
            userId,
            role,
            text,
            timestamp: serverTimestamp()
        });
    } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, CHATS_COL);
    }
};

export const subscribeToChatHistory = (
    userId: string,
    onData: (messages: any[]) => void,
    onError?: (error: any) => void
) => {
    if (!db) return () => {};
    
    const q = query(
        collection(db, CHATS_COL), 
        where("userId", "==", userId),
        orderBy('timestamp', 'asc')
    );
    
    return onSnapshot(q, (snapshot) => {
        const messages = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                // Convert Firestore Timestamp to ISO string for consistency with app logic
                timestamp: data.timestamp instanceof Timestamp ? data.timestamp.toDate().toISOString() : data.timestamp
            };
        });
        onData(messages);
    }, (error) => {
        handleFirestoreError(error, OperationType.LIST, CHATS_COL);
        if (onError) onError(error);
    });
};

/**
 * User Metadata & Super User Status
 */
export const updateUserMetadata = async (userId: string, data: any) => {
    if (!db) return;
    try {
        const userDocRef = doc(db, USERS_COL, userId);
        await setDoc(userDocRef, {
            ...data,
            userId,
            updatedAt: serverTimestamp()
        }, { merge: true });
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, USERS_COL);
    }
};

export const subscribeToUserMetadata = (
    userId: string,
    onData: (data: any) => void,
    onError?: (error: any) => void
) => {
    if (!db) return () => {};
    
    // Direct document listener is more efficient and matches the rules better
    const userDocRef = doc(db, USERS_COL, userId);
    
    return onSnapshot(userDocRef, (snapshot) => {
        if (snapshot.exists()) {
            onData(snapshot.data());
        } else {
            onData(null);
        }
    }, (error) => {
        handleFirestoreError(error, OperationType.GET, `${USERS_COL}/${userId}`);
        if (onError) onError(error);
    });
};

/**
 * Subscribe to Incidents
 */
export const subscribeToIncidents = (
    onData: (_data: Incident[]) => void, 
    onError?: (_error: any) => void
) => {
    if (!db) return () => {}; 

    const q = query(collection(db, INCIDENTS_COL), orderBy('date', 'desc'));
    
    return onSnapshot(q, (snapshot) => {
        const incidents = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        })) as Incident[];
        onData(incidents);
    }, (error) => {
        handleFirestoreError(error, OperationType.LIST, INCIDENTS_COL);
        if (onError) onError(error);
    });
};

export const addIncidentToDb = async (incident: Incident) => {
    if (!db) return;
    try {
        const cleanedData = { ...incident } as any;
        delete cleanedData.id;
        await addDoc(collection(db, INCIDENTS_COL), {
            ...cleanedData,
            updatedAt: serverTimestamp()
        });
    } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, INCIDENTS_COL);
    }
};

export const deleteIncidentFromDb = async (id: string) => {
    if (!db) return;
    try {
        await deleteDoc(doc(db, INCIDENTS_COL, id));
    } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `${INCIDENTS_COL}/${id}`);
    }
};

/**
 * Subscribe to PEP Profiles
 */
export const subscribeToParliamentary = (
    onData: (_data: PEPProfile[]) => void,
    onError?: (_error: any) => void
) => {
    if (!db) return () => {};
    
    return onSnapshot(collection(db, PEP_PROFILES_COL), (snapshot) => {
        const peps = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        })) as PEPProfile[];
        onData(peps);
    }, (error) => {
        handleFirestoreError(error, OperationType.LIST, PEP_PROFILES_COL);
        if (onError) onError(error);
    });
};

export const addParliamentaryToDb = async (pep: PEPProfile) => {
    if (!db) return;
    try {
        const pepCol = collection(db, PEP_PROFILES_COL);
        
        const q = query(
            pepCol, 
            where("name", "==", pep.name),
            where("country", "==", pep.country || 'Rwanda')
        );
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
            const existingDoc = querySnapshot.docs[0];
            const existingData = existingDoc.data() as PEPProfile;
            
            const mergedData = {
                ...existingData,
                ...pep,
                country: pep.country || existingData.country || 'Rwanda',
                intelligenceDossier: (pep.intelligenceDossier && existingData.intelligenceDossier !== pep.intelligenceDossier)
                    ? `${existingData.intelligenceDossier}\n\n[MERGED UPDATE]: ${pep.intelligenceDossier}`
                    : existingData.intelligenceDossier || pep.intelligenceDossier,
                updatedAt: serverTimestamp()
            };
            
            const cleanedData = { ...mergedData } as any;
            delete cleanedData.id;
            await updateDoc(doc(db, PEP_PROFILES_COL, existingDoc.id), cleanedData);
        } else {
            const cleanedData = { ...pep } as any;
            delete cleanedData.id;
            await addDoc(pepCol, {
                ...cleanedData,
                country: pep.country || 'Rwanda',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
        }
    } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, PEP_PROFILES_COL);
    }
};

export const deleteParliamentaryFromDb = async (id: string) => {
    if (!db) return;
    try {
        await deleteDoc(doc(db, PEP_PROFILES_COL, id));
    } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `${PEP_PROFILES_COL}/${id}`);
    }
};

/**
 * Deduplicate PEP Data
 * Scans the database for peps with the same name and constituency, retaining only one.
 */
export const deduplicatePEPs = async (peps: PEPProfile[]) => {
    if (!db) return;
    
    const seen = new Map<string, string>(); // name|country -> id
    const duplicates: string[] = [];

    for (const pep of peps) {
        const country = pep.country || 'Rwanda';
        const key = `${pep.name.toLowerCase().trim()}|${country.toLowerCase().trim()}`;
        if (seen.has(key)) {
            duplicates.push(pep.id);
        } else {
            seen.set(key, pep.id);
        }
    }

    if (duplicates.length === 0) {
        alert("No duplicates detected in the active ledger.");
        return;
    }

    if (!window.confirm(`Detected ${duplicates.length} duplicate entities. Proceed with neutralization?`)) return;

    try {
        for (const id of duplicates) {
            await deleteDoc(doc(db, PEP_PROFILES_COL, id));
        }
        alert(`Successfully neutralized ${duplicates.length} duplicate nodes.`);
    } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, PEP_PROFILES_COL);
    }
};

/**
 * Situation Reports (SitReps)
 */
export const saveSitRep = async (userId: string, queryText: string, report: any) => {
    if (!db) return;
    try {
        await addDoc(collection(db, SITREPS_COL), {
            userId,
            query: queryText,
            report,
            timestamp: serverTimestamp()
        });
    } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, SITREPS_COL);
    }
};

export const subscribeToSitReps = (
    userId: string,
    onData: (reports: any[]) => void,
    onError?: (error: any) => void
) => {
    if (!db) return () => {};
    
    const q = query(
        collection(db, SITREPS_COL), 
        where("userId", "==", userId),
        orderBy('timestamp', 'desc')
    );
    
    return onSnapshot(q, (snapshot) => {
        const reports = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        onData(reports);
    }, (error) => {
        handleFirestoreError(error, OperationType.LIST, SITREPS_COL);
        if (onError) onError(error);
    });
};

/**
 * ONE-TIME SEED FUNCTION
 */
export const seedDatabase = async (
    incidents: Incident[], 
    pepProfiles: PEPProfile[]
) => {
    if (!db) {
        alert("Firebase not configured. Please check firebaseConfig.ts");
        return;
    }

    if (!window.confirm("This will upload current data to Firestore. Continue?")) return;

    try {
        console.log("Seeding Incidents...");
        for (const i of incidents) {
            const cleanedData = { ...i } as any;
            delete cleanedData.id;
            await addDoc(collection(db, INCIDENTS_COL), {
                ...cleanedData,
                createdAt: serverTimestamp()
            });
        }

        console.log("Seeding PEPs...");
        for (const c of pepProfiles) {
            const cleanedData = { ...c } as any;
            delete cleanedData.id;
            await addDoc(collection(db, PEP_PROFILES_COL), {
                ...cleanedData,
                createdAt: serverTimestamp()
            });
        }
        
        alert("Database Seeding Complete!");
    } catch (e: any) {
        console.error("Seeding Error:", e);
        handleFirestoreError(e, OperationType.WRITE, "bulk_seed");
    }
};
