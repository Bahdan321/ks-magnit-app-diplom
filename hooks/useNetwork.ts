import { useEffect, useState } from 'react';
import * as Network from 'expo-network';

export default function useNetwork() {
  const [isConnected, setIsConnected] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;

    async function check() {
      try {
        const state = await Network.getNetworkStateAsync();
        if (!mounted) return;
        // prefer explicit internet reachability when available
        const connected = !!state.isConnected && (state.isInternetReachable ?? true);
        setIsConnected(connected);
      } catch (e) {
        if (mounted) setIsConnected(true);
      }
    }

    check();
    const id = setInterval(check, 5000);
    return () => { mounted = false; clearInterval(id); };
  }, []);

  return isConnected;
}
