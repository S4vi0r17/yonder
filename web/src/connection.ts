export interface Location {
  lat: number;
  lon: number;
  accuracy: number;
}

export type Look = 'short' | 'long';

export interface Partner {
  name: string;
  look: Look;
  online: boolean;
  seenAt: number;
  location: (Location & { at: number }) | null;
}

export type Nudge = 'miss' | 'ask';

// Los mismos mensajes que api/internal/server/messages.go
type Outgoing =
  | { type: 'hello'; token: string }
  | ({ type: 'location' } & Location)
  | { type: 'push'; subscription: PushSubscriptionJSON }
  | { type: 'hide' | 'leave' | Nudge };

export type Incoming =
  | { type: 'state'; vapidKey: string; look: Look; partner?: Partner }
  | { type: 'nudge'; kind: Nudge }
  | { type: 'delivered'; kind: Nudge; to: 'screen' | 'push' | 'nowhere' };

interface Handlers {
  onOpen: () => void;
  onMessage: (message: Incoming) => void;
  onDrop: () => void;
  onLostPlace: () => void;
}

const MAX_RETRY_DELAY = 15_000;

export class Connection {
  private socket: WebSocket | null = null;
  private retryDelay = 1000;
  private retryTimer = 0;
  private readonly token: string;
  private readonly handlers: Handlers;

  constructor(token: string, handlers: Handlers) {
    this.token = token;
    this.handlers = handlers;
    document.addEventListener('visibilitychange', this.followVisibility);
    this.followVisibility();
  }

  send(message: Outgoing): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  // Con la app oculta se desconecta: así el servidor sabe que toca mandar una notificación
  private followVisibility = () => {
    if (document.hidden) this.disconnect();
    else if (!this.socket) this.open();
  };

  private disconnect() {
    clearTimeout(this.retryTimer);
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  private losePlace() {
    document.removeEventListener('visibilitychange', this.followVisibility);
    this.disconnect();
    this.handlers.onLostPlace();
  }

  private open() {
    const socket = new WebSocket(`${location.origin.replace('http', 'ws')}/api/ws`);
    this.socket = socket;
    socket.onopen = () => {
      if (socket !== this.socket) return;
      this.retryDelay = 1000;
      this.send({ type: 'hello', token: this.token });
      this.handlers.onOpen();
    };
    socket.onmessage = ({ data }) => {
      if (socket !== this.socket) return;
      const message: Incoming | { type: 'lostPlace' } = JSON.parse(data);
      if (message.type === 'lostPlace') this.losePlace();
      else this.handlers.onMessage(message);
    };
    socket.onclose = () => {
      if (socket !== this.socket) return;
      this.socket = null;
      this.handlers.onDrop();
      this.retryTimer = window.setTimeout(() => this.open(), this.retryDelay);
      this.retryDelay = Math.min(this.retryDelay * 2, MAX_RETRY_DELAY);
    };
  }
}
