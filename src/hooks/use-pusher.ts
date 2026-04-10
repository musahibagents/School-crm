"use client";

import { useEffect, useRef } from "react";
import { getPusherClient } from "@/lib/pusher-client";
import type { Channel } from "pusher-js";

/**
 * Subscribe to a Pusher channel and listen for events.
 * Automatically connects and disconnects on mount/unmount.
 *
 * Usage:
 * ```tsx
 * usePusher(`private-user-${userId}`, "new-notification", (data) => {
 *   // Handle the real-time event
 * });
 * ```
 */
export function usePusher(
  channelName: string | null,
  eventName: string,
  callback: (data: Record<string, unknown>) => void
) {
  const channelRef = useRef<Channel | null>(null);
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!channelName) return;

    const client = getPusherClient();
    if (!client) return;

    const channel = client.subscribe(channelName);
    channelRef.current = channel;

    channel.bind(eventName, (data: Record<string, unknown>) => {
      callbackRef.current(data);
    });

    return () => {
      channel.unbind(eventName);
      client.unsubscribe(channelName);
      channelRef.current = null;
    };
  }, [channelName, eventName]);
}

/**
 * Subscribe to multiple events on the same channel.
 */
export function usePusherMulti(
  channelName: string | null,
  handlers: Record<string, (data: Record<string, unknown>) => void>
) {
  const channelRef = useRef<Channel | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!channelName) return;

    const client = getPusherClient();
    if (!client) return;

    const channel = client.subscribe(channelName);
    channelRef.current = channel;

    const eventNames = Object.keys(handlers);
    for (const event of eventNames) {
      channel.bind(event, (data: Record<string, unknown>) => {
        handlersRef.current[event]?.(data);
      });
    }

    return () => {
      for (const event of eventNames) {
        channel.unbind(event);
      }
      client.unsubscribe(channelName);
      channelRef.current = null;
    };
  }, [channelName, JSON.stringify(Object.keys(handlers))]);
}
