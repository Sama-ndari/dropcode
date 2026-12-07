"use strict";

/**
 * Peer-to-peer transport for Dropcode, built on Trystero.
 *
 * The code is a rendezvous number, not a key to a locker: both tabs join a
 * room named after it, the payload travels straight from one browser to the
 * other over encrypted WebRTC, and nothing is ever written to a server.
 *
 * window.DropcodeTransport = { offer, claim, TransportError }
 */
(function registerTransport(global, trystero, config) {
  const ACTION_PARCEL = "parcel";
  const ACTION_ACK = "ack";
  const ROOM_FULL = "room-full";

  /** An error the UI can show: `messageKey` names the string to display. */
  class TransportError extends Error {
    constructor(messageKey, cause) {
      super(messageKey);
      this.name = "TransportError";
      this.messageKey = messageKey;
      this.cause = cause;
    }
  }

  function randomCode() {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return String(buffer[0] % 10 ** config.codeLength).padStart(
      config.codeLength,
      "0",
    );
  }

  /**
   * Joins the room for a code. `password` encrypts the rendezvous itself, so
   * relay operators see neither the room nor who is in it; `maxUsers: 2` keeps
   * a third party out of a handover already under way.
   */
  function joinCodeRoom(code) {
    return trystero.joinRoom(
      {
        appId: config.appId,
        password: code,
        maxUsers: 2,
        identity: "none",
      },
      `code-${code}`,
    );
  }

  async function leaveQuietly(room) {
    try {
      await room.leave();
    } catch (error) {
      console.error("[dropcode] leaving the room failed", error);
    }
  }

  /** Resolves once the room is live, or rejects with a UI-ready error. */
  function waitForRoom(room) {
    return new Promise((resolve, reject) => {
      const stopListening = room.onError((error) => {
        reject(
          error?.code === ROOM_FULL
            ? new TransportError(ROOM_FULL, error)
            : error,
        );
      });
      room.ready.then(resolve, reject).finally(stopListening);
    });
  }

  /**
   * Opens a room under a fresh code and waits there for a receiver.
   *
   * @param {string} body payload to hand over
   * @param {{onDelivered: Function, onExpired: Function, onFailure: Function}} handlers
   * @returns {Promise<{code: string, cancel: Function}>} the code to share
   */
  async function offer(body, handlers) {
    for (let attempt = 0; attempt < config.maxCodeAttempts; attempt += 1) {
      const code = randomCode();
      const room = joinCodeRoom(code);
      try {
        await waitForRoom(room);
      } catch (error) {
        await leaveQuietly(room);
        // Another sender already waits on this code: try a different one.
        if (error instanceof TransportError && error.message === ROOM_FULL)
          continue;
        throw new TransportError("msg_relay_unreachable", error);
      }
      return { code, cancel: startWaiting(room, body, handlers) };
    }
    throw new TransportError("msg_pool_full");
  }

  /**
   * Sends the payload to the first peer that turns up, then closes the room.
   * Returns a cancel function that also stops the expiry timer.
   */
  function startWaiting(room, body, handlers) {
    const parcel = room.makeAction(ACTION_PARCEL);
    const ack = room.makeAction(ACTION_ACK);
    let settled = false;

    const close = async () => {
      if (settled) return;
      settled = true;
      clearTimeout(expiryTimer);
      await leaveQuietly(room);
    };

    const expiryTimer = setTimeout(() => {
      if (settled) return;
      close().then(() => handlers.onExpired());
    }, config.waitMs);

    ack.onMessage(() => {
      if (settled) return;
      close().then(() => handlers.onDelivered());
    });

    room.onPeerJoin(async ({ peerId }) => {
      if (settled) return;
      try {
        await parcel.send(body, { target: peerId });
      } catch (error) {
        console.error("[dropcode] handing the payload over failed", error);
        await close();
        handlers.onFailure(new TransportError("msg_handoff_failed", error));
      }
    });

    room.onError((error) => {
      console.error("[dropcode] the rendezvous reported an error", error);
    });

    return close;
  }

  /**
   * Joins the room for a code and waits for the sender's payload.
   *
   * @param {string} code the code typed by the reader
   * @returns {Promise<string>} the payload
   */
  async function claim(code) {
    const room = joinCodeRoom(code);
    try {
      await waitForRoom(room);
    } catch (error) {
      await leaveQuietly(room);
      if (error instanceof TransportError && error.message === ROOM_FULL) {
        throw new TransportError("msg_code_busy", error);
      }
      throw new TransportError("msg_relay_unreachable", error);
    }

    const parcel = room.makeAction(ACTION_PARCEL);
    const ack = room.makeAction(ACTION_ACK);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(async () => {
        await leaveQuietly(room);
        reject(new TransportError("msg_nobody_waiting"));
      }, config.claimTimeoutMs);

      parcel.onMessage(async (payload) => {
        clearTimeout(timer);
        try {
          await ack.send(1);
        } catch (error) {
          console.error("[dropcode] acknowledging the payload failed", error);
        }
        await leaveQuietly(room);
        resolve(typeof payload === "string" ? payload : String(payload));
      });
    });
  }

  global.DropcodeTransport = Object.freeze({ offer, claim, TransportError });
})(window, window.Trystero, window.DropcodeConfig);
