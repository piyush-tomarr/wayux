/** Resolves when the work is done. Rejects to get the message again. */
export type MessageHandler = (message: string, deliveries: number) => Promise<void>

/** Waits for running work, then stops. */
export type Stop = () => Promise<void>

/** What a message system has to provide. Delivery is "at least once". */
export interface Broker {
  publish(topic: string, message: string): Promise<void>
  /** Every group gets every message. In a group, each message goes to one process. */
  subscribe(
    topic: string,
    group: string,
    concurrency: number,
    handle: MessageHandler,
  ): Promise<Stop>
  ready(): Promise<boolean>
  close(): Promise<void>
}
