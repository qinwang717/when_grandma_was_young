import { createContext, useContext, useState, useCallback, useRef } from "react";

interface TreeNavContextValue {
  drifted: boolean;
  setDrifted: (v: boolean) => void;
  refocusCallback: React.MutableRefObject<(() => void) | null>;
  refocus: () => void;
}

const TreeNavContext = createContext<TreeNavContextValue | null>(null);

export function TreeNavProvider({ children }: { children: React.ReactNode }) {
  const [drifted, setDrifted] = useState(false);
  const refocusCallback = useRef<(() => void) | null>(null);

  const refocus = useCallback(() => {
    refocusCallback.current?.();
    setDrifted(false);
  }, []);

  return (
    <TreeNavContext.Provider value={{ drifted, setDrifted, refocusCallback, refocus }}>
      {children}
    </TreeNavContext.Provider>
  );
}

export function useTreeNav() {
  const ctx = useContext(TreeNavContext);
  if (!ctx) throw new Error("useTreeNav must be used inside TreeNavProvider");
  return ctx;
}
