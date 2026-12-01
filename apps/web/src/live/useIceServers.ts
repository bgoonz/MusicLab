import { useEffect, useState } from "react";
import { useServices } from "../app/services";
import { FREE_API } from "../services/generation";
import { STUN } from "./useCall";

/**
 * STUN, plus short-lived TURN relay credentials from the Worker when it has them (Cloudflare
 * Realtime TURN). A relay lets calls connect on networks that block direct peer-to-peer traffic.
 * Without the Worker or its TURN secrets, calls use STUN only.
 */
export function useIceServers(): RTCIceServer[] {
  const { auth } = useServices();
  const [servers, setServers] = useState<RTCIceServer[]>(STUN);
  useEffect(() => {
    if (!FREE_API) return;
    let live = true;
    void auth.idToken().then(async (token) => {
      if (!token) return;
      const response = await fetch(`${FREE_API}/free/turn`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) return;
      const json = (await response.json()) as { iceServers?: RTCIceServer | RTCIceServer[] };
      const turn = json.iceServers ? (Array.isArray(json.iceServers) ? json.iceServers : [json.iceServers]) : [];
      if (live && turn.length) setServers([...STUN, ...turn]);
    }).catch(() => {});
    return () => { live = false; };
  }, [auth]);
  return servers;
}
