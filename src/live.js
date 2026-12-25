// Tells the scoreboard window what the player is doing right now, without a network.
const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel("last-seen-live") : null;

export const Live = {
  /** state.phase is "idle", "playing" or "finished". */
  send(state) {
    channel?.postMessage(state);
  },
  onState(callback) {
    channel?.addEventListener("message", (event) => callback(event.data));
  },
};
