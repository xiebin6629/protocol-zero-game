/**
 * GameMediator - Central communication hub for the game
 * Implements the Mediator Pattern for decoupled component communication
 * 
 * This singleton class handles all inter-component messaging,
 * ensuring game logic remains platform-agnostic and follows Clean Architecture.
 */

// Event callback type definition
type EventCallback = (sender: object, data?: unknown) => void;

// Interface for event subscriptions
interface Subscription {
  id: string;
  callback: EventCallback;
}

// Singleton instance holder
let instance: GameMediator | null = null;

/**
 * GameMediator class - Implements the Mediator Pattern
 * Provides a centralized event bus for game components
 */
export class GameMediator {
  private subscribers: Map<string, Subscription[]>;

  private constructor() {
    this.subscribers = new Map();
  }

  /**
   * Get the singleton instance of GameMediator
   */
  public static getInstance(): GameMediator {
    if (!instance) {
      instance = new GameMediator();
    }
    return instance;
  }

  /**
   * Reset the mediator (useful for testing)
   */
  public static resetInstance(): void {
    instance = null;
  }

  /**
   * Notify all subscribers of a specific event
   * @param sender - The object that triggered the event
   * @param event - The event name/type
   * @param data - Optional data payload
   */
  public notify(sender: object, event: string, data?: unknown): void {
    const eventSubscribers = this.subscribers.get(event);
    if (eventSubscribers) {
      eventSubscribers.forEach((subscription) => {
        try {
          subscription.callback(sender, data);
        } catch (error) {
          console.error(`[GameMediator] Error in event handler for "${event}":`, error);
        }
      });
    }
  }

  /**
   * Subscribe to a specific event
   * @param event - The event name to subscribe to
   * @param callback - The callback function to execute when the event is triggered
   * @returns A subscription ID that can be used to unsubscribe
   */
  public subscribe(event: string, callback: EventCallback): string {
    const id = this.generateSubscriptionId();
    const subscription: Subscription = { id, callback };

    if (!this.subscribers.has(event)) {
      this.subscribers.set(event, []);
    }

    this.subscribers.get(event)!.push(subscription);
    return id;
  }

  /**
   * Unsubscribe from an event using the subscription ID
   * @param event - The event name
   * @param subscriptionId - The subscription ID returned from subscribe()
   */
  public unsubscribe(event: string, subscriptionId: string): boolean {
    const eventSubscribers = this.subscribers.get(event);
    if (eventSubscribers) {
      const index = eventSubscribers.findIndex((sub) => sub.id === subscriptionId);
      if (index !== -1) {
        eventSubscribers.splice(index, 1);
        return true;
      }
    }
    return false;
  }

  /**
   * Remove all subscribers for a specific event
   * @param event - The event name to clear
   */
  public clearEvent(event: string): void {
    this.subscribers.delete(event);
  }

  /**
   * Remove all subscribers from all events
   */
  public clearAll(): void {
    this.subscribers.clear();
  }

  /**
   * Generate a unique subscription ID
   */
  private generateSubscriptionId(): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// Export singleton getter for convenience
export const getMediator = (): GameMediator => GameMediator.getInstance();
