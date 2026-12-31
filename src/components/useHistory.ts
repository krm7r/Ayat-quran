"use client";

import { useCallback, useState } from "react";

type State<T> = { past: T[]; present: T; future: T[]; key: string; at: number };

/** Undo/redo. Updates sharing a `key` in quick succession (a drag, a slider) form one step. */
export function useHistory<T>(initial: T) {
  const [state, setState] = useState<State<T>>({ past: [], present: initial, future: [], key: "", at: 0 });
  const set = useCallback((update: (value: T) => T, key = "") => {
    setState((s) => {
      const present = update(s.present);
      if (present === s.present) return s;
      const now = Date.now();
      const merge = key !== "" && key === s.key && now - s.at < 900;
      return { past: merge ? s.past : [...s.past, s.present].slice(-80), present, future: [], key, at: now };
    });
  }, []);
  const undo = useCallback(() => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past.at(-1)!, future: [s.present, ...s.future], key: "", at: 0 } : s)), []);
  const redo = useCallback(() => setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), key: "", at: 0 } : s)), []);
  const reset = useCallback((value: T) => setState({ past: [], present: value, future: [], key: "", at: 0 }), []);
  return { value: state.present, set, undo, redo, reset, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
