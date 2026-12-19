import { useEffect, useState } from 'react';

// `useEffect` is not invoked during server rendering, meaning
// we can use this to determine if we're on the server or not.
export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  const [value, setValue] = useState<S | C>(server);
  useEffect(() => {
    // Use setTimeout to defer the state update to the next tick
    // This avoids calling setState synchronously within the effect
    const timer = setTimeout(() => {
      setValue(client);
    }, 0);
    return () => clearTimeout(timer);
  }, [client]);

  return value;
}
