import { useEffect, useState } from "react";

export function useOnlineStatus(): { online: boolean; swActive: boolean } {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const [swActive, setSwActive] = useState(false);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    let cancelled = false;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((registration) => {
          if (!cancelled && registration.active) setSwActive(true);
        })
        .catch(() => undefined);
      const onControl = () => setSwActive(true);
      navigator.serviceWorker.addEventListener("controllerchange", onControl);
      if (navigator.serviceWorker.controller) setSwActive(true);
      return () => {
        cancelled = true;
        window.removeEventListener("online", on);
        window.removeEventListener("offline", off);
        navigator.serviceWorker.removeEventListener("controllerchange", onControl);
      };
    }
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  return { online, swActive };
}
