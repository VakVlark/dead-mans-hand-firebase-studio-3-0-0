
import { initializeApp } from "firebase/app";
import { getFirestore, doc, onSnapshot, updateDoc, setDoc } from "firebase/firestore";
import { GameState, LogEntry, GameConfig } from "../types";

// --- CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyD4baH0uO7cLxWL0_I2ymL5LMYq6GpkDWg",
  authDomain: "dead-mans-hand-prod.firebaseapp.com",
  projectId: "dead-mans-hand-prod",
  storageBucket: "dead-mans-hand-prod.firebasestorage.app",
  messagingSenderId: "741349241821",
  appId: "1:741349241821:web:859ab431083d7e05107c34"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Helper to generate Noir Case ID
const generateCaseId = () => {
    // Format: CASE-[4-char-timestamp]-[4-char-random]
    // e.g. CASE-Z9B2-X7Q1
    const timestamp = Date.now().toString(36).toUpperCase().slice(-4);
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `CASE-${timestamp}-${random}`;
};

// Helper to strip undefined values which Firestore rejects
const sanitizeForFirestore = (obj: any): any => {
    return JSON.parse(JSON.stringify(obj));
};

export const createNewGame = async (initialState: GameState, config: GameConfig): Promise<string> => {
    try {
        const fullState = { ...initialState, config };
        const cleanState = sanitizeForFirestore(fullState);

        const gameData = {
            state: cleanState, // Inject config into state
            log: [],
            lastUpdated: new Date().toISOString()
        };
        
        // Generate custom ID
        const customId = generateCaseId();
        const docRef = doc(db, "games", customId);
        
        // Use setDoc instead of addDoc to enforce our custom ID
        await setDoc(docRef, gameData);
        
        return customId;
    } catch (e) {
        console.error("Error creating game:", e);
        throw new Error("Failed to initialize game database.");
    }
};


export const saveTurn = async (gameId: string, newState: GameState, newLog: LogEntry[]) => {
    if (!gameId) return;
    try {
        const gameRef = doc(db, "games", gameId);
        
        // We overwrite the whole state to stay consistent.
        // Sanitize first to remove 'undefined' fields (like optional activePuzzle)
        const cleanState = sanitizeForFirestore(newState);
        const cleanLog = sanitizeForFirestore(newLog);

        await updateDoc(gameRef, {
            state: cleanState,
            log: cleanLog,
            lastUpdated: new Date().toISOString()
        });
    } catch (e) {
        console.error("Error saving turn:", e);
        // We don't throw here to avoid interrupting the user flow, 
        // but we might want to show a small UI toast in a real app.
    }
};

export const subscribeToGame = (gameId: string, onUpdate: (data: { state: GameState, log: LogEntry[] } | null) => void) => {
    return onSnapshot(doc(db, "games", gameId), (doc) => {
        if (doc.exists()) {
            const data = doc.data();
            onUpdate({ 
                state: { ...data.state, gameId }, // Ensure gameId is in state
                log: data.log 
            });
        } else {
            // CASE NOT FOUND
            onUpdate(null);
        }
    }, (error) => {
        console.error("Subscription Error:", error);
        onUpdate(null);
    });
};
