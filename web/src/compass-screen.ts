import { compass } from './compass.ts';
import { Connection, type Incoming, type Location, type Nudge, type Partner } from './connection.ts';
import { find } from './dom.ts';
import { cardinal, formatDistance, timeAgo } from './format.ts';
import { areTogether, bearingBetween, distanceBetween, heartRate } from './geo.ts';
import { watchLocation } from './location.ts';
import { currentSubscription, subscribe } from './push.ts';
import type { Scene } from './scene/scene.ts';
import { closeSettings, setUpSessionSettings } from './settings.ts';
import { texts } from './texts.ts';
import { toast } from './toast.ts';

const HIDDEN_KEY = 'yonder-hidden';
const SHARE_INTERVAL = 5000;
const NUDGE_COOLDOWN = 4000;
const RENDER_INTERVAL = 250;
const FRESH_LOCATION_AGE = 5 * 60_000;
const SEARCHING_BPM = 50;

const isPhone = matchMedia('(pointer: coarse)').matches;

interface Sight {
  distance: number;
  bearing: number;
  isTogether: boolean;
}

export function openCompassScreen(token: string, scene: Scene, onLostPlace: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  let myLocation: Location | null = null;
  let partner: Partner | null = null;
  let vapidKey = '';
  let isConnected = false;
  let isLocationDenied = false;
  let isHidden = localStorage.getItem(HIDDEN_KEY) === 'yes';
  let lastSharedAt = 0;

  const connection = new Connection(token, {
    onOpen: () => {
      shareLocation();
      sendSubscription();
    },
    onMessage: receive,
    onDrop: () => {
      isConnected = false;
      render();
    },
    onLostPlace: () => {
      close();
      onLostPlace();
    },
  });

  const stopWatchingLocation = watchLocation(
    (location) => {
      myLocation = location;
      isLocationDenied = false;
      if (Date.now() - lastSharedAt > SHARE_INTERVAL) shareLocation();
      render();
    },
    () => {
      isLocationDenied = true;
      render();
    },
  );
  const renderTimer = setInterval(render, RENDER_INTERVAL);

  find('miss').addEventListener('click', () => sendNudge('miss'), { signal });
  find('ask').addEventListener('click', () => sendNudge('ask'), { signal });
  setUpSessionSettings(
    {
      isHidden: () => isHidden,
      enablePush,
      toggleSharing,
      leave: () => connection.send({ type: 'leave' }),
    },
    signal,
  );
  render();

  function close() {
    controller.abort();
    stopWatchingLocation();
    clearInterval(renderTimer);
    closeSettings();
    Object.assign(scene.view, { isMapVisible: false, isPartnerOnline: false, isTogether: false });
  }

  function receive(message: Incoming) {
    switch (message.type) {
      case 'state':
        isConnected = true;
        partner = message.partner ?? null;
        vapidKey = message.vapidKey;
        scene.view.myLook = message.look;
        if (partner) scene.view.partnerLook = partner.look;
        render();
        break;
      case 'nudge':
        receiveNudge(message.kind);
        break;
      case 'delivered':
        toast(texts.delivered[message.to]);
        break;
    }
  }

  function receiveNudge(kind: Nudge) {
    const name = partner?.name ?? '';
    toast(kind === 'miss' ? texts.missReceived(name) : texts.askReceived(name));
    if (kind === 'miss') scene.sewHeart();
    navigator.vibrate?.([80, 60, 80]);
  }

  function sendNudge(kind: Nudge) {
    if (!connection.send({ type: kind })) return;
    if (kind === 'miss') scene.releaseHearts(5);
    setNudgesDisabled(true);
    setTimeout(() => setNudgesDisabled(false), NUDGE_COOLDOWN);
  }

  function shareLocation() {
    if (isHidden || !myLocation) return;
    if (connection.send({ type: 'location', ...myLocation })) lastSharedAt = Date.now();
  }

  function toggleSharing() {
    // Sin conexión el servidor seguiría mostrando la ubicación: mejor no decir que se ocultó
    if (!isHidden && !connection.send({ type: 'hide' })) {
      toast(texts.errors.other);
      return;
    }
    isHidden = !isHidden;
    localStorage.setItem(HIDDEN_KEY, isHidden ? 'yes' : 'no');
    shareLocation();
    render();
  }

  async function enablePush() {
    try {
      await subscribe(vapidKey);
      await sendSubscription();
    } catch (error) {
      console.warn('No se pudieron activar los avisos', error);
      toast(texts.errors.other);
    }
  }

  async function sendSubscription() {
    const subscription = await currentSubscription();
    if (subscription) connection.send({ type: 'push', subscription: subscription.toJSON() });
  }

  function render() {
    const sight = sightBetween(myLocation, partner?.location ?? null);

    Object.assign(scene.view, {
      isMapVisible: true,
      heading: compass.heading ?? 0,
      bearing: sight?.bearing ?? null,
      bpm: sight ? heartRate(sight.distance) : SEARCHING_BPM,
      isPartnerOnline: partner?.online ?? false,
      isTogether: sight?.isTogether ?? false,
    });

    setText('partner-name', partner?.name ?? (isConnected ? texts.waiting : texts.connecting));
    setText('partner-status', partnerStatus());
    setText('distance', sight ? describe(sight) : '');
    setText('hint', hint(sight));
  }

  function partnerStatus(): string {
    if (!isConnected) return partner ? texts.connecting : '';
    if (!partner) return texts.waitingHint;
    if (partner.online) return texts.online;
    return texts.seen(timeAgo(partner.location?.at ?? partner.seenAt));
  }

  function hint(sight: Sight | null): string {
    if (sight?.isTogether) return '';
    if (isLocationDenied) return texts.locationDenied;
    if (!myLocation) return texts.locating;
    if (isHidden) return texts.hidden;
    if (partner && !partner.location) return texts.noLocation;
    if (!sight) return '';
    if (compass.needsCalibration) return texts.calibrate;
    if (compass.heading !== null) return '';
    if (!isPhone) return texts.noCompass;
    return compass.hasOnlyRelativeReadings ? texts.compassMissing : texts.compassBlocked;
  }
}

function sightBetween(mine: Location | null, theirs: Partner['location']): Sight | null {
  if (!mine || !theirs) return null;
  const distance = distanceBetween(mine, theirs);
  const isFresh = Date.now() - theirs.at < FRESH_LOCATION_AGE;
  return {
    distance,
    bearing: bearingBetween(mine, theirs),
    isTogether: isFresh && areTogether(distance, [mine.accuracy, theirs.accuracy]),
  };
}

function describe({ distance, bearing, isTogether }: Sight): string {
  return isTogether ? texts.together : texts.away(formatDistance(distance), cardinal(bearing));
}

function setNudgesDisabled(isDisabled: boolean) {
  for (const id of ['miss', 'ask']) find<HTMLButtonElement>(id).disabled = isDisabled;
}

// Se llama cuatro veces por segundo: un lector de pantalla solo debe enterarse de lo que cambió
function setText(id: string, text: string) {
  const element = find(id);
  if (element.textContent !== text) element.textContent = text;
}
