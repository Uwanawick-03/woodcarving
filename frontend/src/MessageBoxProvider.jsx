import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const MessageBoxContext = createContext({
  showMessage: async () => {},
  showConfirm: async () => false,
});

export function MessageBoxProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);

  // pull next message when current is cleared
  useEffect(() => {
    if (!current && queue.length > 0) {
      setCurrent(queue[0]);
      setQueue((q) => q.slice(1));
    }
  }, [current, queue]);

  const enqueue = useCallback(
    (payload) =>
      new Promise((resolve) => {
        setQueue((q) => [...q, { ...payload, resolve }]);
      }),
    []
  );

  const showMessage = useCallback(
    ({ title = "Message", message = "", okText = "OK" } = {}) =>
      enqueue({ type: "message", title, message: String(message), okText }),
    [enqueue]
  );

  const showConfirm = useCallback(
    ({ title = "Confirm", message = "", okText = "OK", cancelText = "Cancel" } = {}) =>
      enqueue({ type: "confirm", title, message: String(message), okText, cancelText }),
    [enqueue]
  );

  const handleClose = useCallback(
    (result) => {
      if (current?.resolve) current.resolve(result);
      setCurrent(null);
    },
    [current]
  );

  // expose to window for legacy alert usage; confirm should be updated manually
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__messageBox = { showMessage, showConfirm };
      window.alert = (msg) => showMessage({ message: msg });
    }
    return () => {
      if (typeof window !== "undefined" && window.__messageBox?.showMessage === showMessage) {
        delete window.__messageBox;
      }
    };
  }, [showMessage, showConfirm]);

  const value = useMemo(() => ({ showMessage, showConfirm }), [showMessage, showConfirm]);

  return (
    <MessageBoxContext.Provider value={value}>
      {children}
      {current && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-3">{current.title}</h3>
            <div className="text-sm text-gray-700 whitespace-pre-wrap mb-6">{current.message}</div>
            <div className="flex justify-end gap-2">
              {current.type === "confirm" && (
                <button
                  className="px-4 py-2 rounded border border-gray-300 text-gray-700 hover:bg-gray-50"
                  onClick={() => handleClose(false)}
                >
                  {current.cancelText || "Cancel"}
                </button>
              )}
              <button
                className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => handleClose(current.type === "confirm" ? true : undefined)}
              >
                {current.okText || "OK"}
              </button>
            </div>
          </div>
        </div>
      )}
    </MessageBoxContext.Provider>
  );
}

export function useMessageBox() {
  return useContext(MessageBoxContext);
}

// convenient import for components that don't use hooks directly
export const messageBox = {
  show: (options) => window.__messageBox?.showMessage(options),
  confirm: (options) => window.__messageBox?.showConfirm(options),
};


