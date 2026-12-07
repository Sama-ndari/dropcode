"use strict";

/**
 * Dropcode runtime configuration.
 *
 * Dropcode holds nothing: the two browsers meet in a room named after the code
 * and hand the payload over directly. The sender's tab is the only place the
 * payload lives, and only while that tab waits.
 */
window.DropcodeConfig = Object.freeze({
  // Namespaces the rendezvous so other Trystero apps never collide with ours.
  appId: "dropcode.samandari.dev",
  codeLength: 4,
  // How long a code stays claimable while the sender's tab waits.
  waitMs: 15 * 60 * 1000,
  // How long a receiver tries to reach the sender before giving up.
  claimTimeoutMs: 25000,
  // Attempts to find a code no other sender is already waiting on.
  maxCodeAttempts: 5,
});
