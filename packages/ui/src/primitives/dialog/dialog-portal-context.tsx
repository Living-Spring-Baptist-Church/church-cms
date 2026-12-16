"use client";

import { createContext } from "react";

/**
 * The open Dialog element. Popups inside a modal dialog (a select's list) portal into it, because
 * anything outside the dialog is inert and drawn underneath it.
 */
export const DialogPortalContext = createContext<HTMLElement | null>(null);
