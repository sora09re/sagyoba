import { createContext } from "react";

export const SendCommentContext = createContext<((text: string) => void) | undefined>(undefined);
