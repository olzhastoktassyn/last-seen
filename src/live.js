// Tells the scoreboard window what the player is doing right now, without a network.
const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel("last-seen-live") : null;
let currentState = null;
const listeners = new Set();

channel?.addEventListener("message", (event) => {
  if (event.data?.type === "request-state") {
    if (currentState) channel.postMessage({ type: "state", state: currentState });
  } else if (event.data?.type === "state") {
    for (const callback of listeners) callback(event.data.state);
  }
});

export const Live = {
  /** state.phase is "idle", "playing" or "finished". */
  send(state) {
    currentState = state;
    channel?.postMessage({ type: "state", state });
  },
  onState(callback) {
    listeners.add(callback);
    channel?.postMessage({ type: "request-state" });
  },
};
