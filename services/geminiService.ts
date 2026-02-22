
import { getFunctions, httpsCallable, Functions } from "firebase/functions";
import { GameState, GeminiResponse, LogEntry, GamePhase } from "../types";

// Initialize lazily to ensure Firebase app is ready
let functions: Functions;
const getFunctionsInstance = () => {
    if (!functions) {
        functions = getFunctions();
    }
    return functions;
};


export const queryDirector = async (
    query: string,
    gameState: GameState,
    modelId: string,
    _lastError?: string | null
): Promise<string> => {
    if (!gameState.gameId) throw new Error("No gameId for director query.");

    const funcs = getFunctionsInstance();
    const queryDirectorFn = httpsCallable<any, { text: string }>(funcs, 'queryDirector');

    const result = await queryDirectorFn({
        gameId: gameState.gameId,
        query,
        selectedModel: modelId,
    });

    return result.data.text;
};

export const generateNextTurn = async (
  userInput: string, // Changed from userThought
  currentState: GameState,
  _history: LogEntry[],
  phase: GamePhase,
  modelId: string
): Promise<GeminiResponse> => {
    if (!currentState.gameId) throw new Error("No gameId for turn.");

    const funcs = getFunctionsInstance();
    // Correctly call the 'playTurn' function
    const playTurnFn = httpsCallable<any, GeminiResponse>(funcs, 'playTurn');

    const result = await playTurnFn({
        gameId: currentState.gameId,
        userInput, // Pass userInput instead of userThought
        phase,
        selectedModel: modelId,
    });

    return result.data;
};

export const verifyAdminPanelPassword = async (password: string): Promise<boolean> => {
    const funcs = getFunctionsInstance();
    const verifyAdminFn = httpsCallable<{ password: string }, { ok: boolean }>(funcs, 'verifyAdminPanelPassword');

    try {
        const result = await verifyAdminFn({ password });
        return result.data?.ok === true;
    } catch (_error) {
        return false;
    }
};
