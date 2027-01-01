import { Connection, type Location, type Nudge, type Partner } from './connection.ts';
import { confirmOnSecondTap, find, toast } from './dom.ts';
import { areTogether, bearingBetween, distanceBetween, heartRate } from './geo.ts';
import { currentSubscription, pushState, subscribe } from './push.ts';
import type { Scene } from './scene/scene.ts';
import { compass, watchLocation } from './sensors.ts';
import { cardinal, formatDistance, texts, timeAgo } from './texts.ts';

const HIDDEN = 'yonder-hidden';
const SEND_EVERY = 5000;
const NUDGE_COOLDOWN = 4000;
const FRESH_FOR = 5 * 60_000;

export function openCompass(token: string, scene: Scene, onLostPlace: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const settings = find<HTMLDialogElement>('settings');
  let mine: Location | null = null;
  let partner: Partner | null = null;
  let vapidKey = '';
  let isConnected = false;
  let isDenied = false;
  let isHidden = localStorage.getItem(HIDDEN) === 'yes';
  let sentAt = 0;

  const connection = new Connection(token, {
    onOpen: () => {
      shareLocation();
      sendSubscription();
    },
    onMessage: (message) => {
      if (message.type === 'state') {
        isConnected = true;
        partner = message.partner ?? null;
        vapidKey = message.vapidKey;
        render();
      } else if (message.type === 'nudge') {
        receive(message.kind);
      } else {
        const answers = { screen: texts.deliveredScreen, push: texts.deliveredPush, nowhere: texts.deliveredNowhere };
        toast(answers[message.to]);
      }
    },
    onDrop: () => {
      isConnected = false;
      render();
    },
    onLostPlace: () => {
      controller.abort();
      stopWatching();
      clearInterval(timer);
      settings.close();
      Object.assign(scene.view, { isDialVisible: false, isPartnerOnline: false, isTogether: false });
      onLostPlace();
    },
  });

  const stopWatching = watchLocation(
    (location) => {
      mine = location;
      isDenied = false;
      if (Date.now() - sentAt > SEND_EVERY) shareLocation();
      render();
    },
    () => {
      isDenied = true;
      render();
    },
  );
  // El rumbo cambia todo el tiempo; los textos, no
  const timer = setInterval(render, 250);

  function shareLocation() {
    if (isHidden || !mine) return;
    if (connection.send({ type: 'location', ...mine })) sentAt = Date.now();
  }

  async function sendSubscription() {
    const subscription = await currentSubscription();
    if (subscription) connection.send({ type: 'push', subscription: subscription.toJSON() });
  }

  function receive(kind: Nudge) {
    const name = partner?.name ?? '';
    toast(kind === 'miss' ? texts.missReceived(name) : texts.askReceived(name));
    if (kind === 'miss') scene.sewHeart();
    navigator.vibrate?.([80, 60, 80]);
  }

  function nudge(kind: Nudge) {
    if (!connection.send({ type: kind })) return;
    if (kind === 'miss') scene.releaseHearts(5);
    const buttons = [find<HTMLButtonElement>('miss'), find<HTMLButtonElement>('ask')];
    for (const button of buttons) button.disabled = true;
    setTimeout(() => {
      for (const button of buttons) button.disabled = false;
    }, NUDGE_COOLDOWN);
  }

  function render() {
    const theirs = partner?.location ?? null;
    const distance = mine && theirs ? distanceBetween(mine, theirs) : null;
    const bearing = mine && theirs ? bearingBetween(mine, theirs) : null;
    const isFresh = theirs !== null && Date.now() - theirs.at < FRESH_FOR;
    const isTogether =
      distance !== null &&
      mine !== null &&
      theirs !== null &&
      isFresh &&
      areTogether(distance, [mine.accuracy, theirs.accuracy]);

    Object.assign(scene.view, {
      isDialVisible: true,
      heading: compass.heading ?? 0,
      bearing,
      bpm: distance === null ? 50 : heartRate(distance),
      isPartnerOnline: partner?.online ?? false,
      isTogether,
    });

    setText('partner-name', partner?.name ?? (isConnected ? texts.waiting : texts.connecting));
    setText('partner-status', partnerStatus());
    setText('distance', isTogether ? texts.together : whereabouts(distance, bearing));
    setText('hint', isTogether ? '' : hint(bearing));
  }

  function partnerStatus(): string {
    if (!isConnected) return partner ? texts.connecting : '';
    if (!partner) return texts.waitingHint;
    if (partner.online) return texts.online;
    return texts.seen(timeAgo(partner.location?.at ?? partner.seenAt));
  }

  function hint(bearing: number | null): string {
    if (isDenied) return texts.locationDenied;
    if (!mine) return texts.locating;
    if (isHidden) return texts.hidden;
    if (partner && !partner.location) return texts.noLocation;
    if (bearing === null) return '';
    if (compass.needsCalibration) return texts.calibrate;
    return compass.heading === null ? texts.noCompass : '';
  }

  async function renderSettings() {
    const state = await pushState();
    const button = find<HTMLButtonElement>('enable-push');
    button.hidden = state === 'unsupported';
    button.disabled = state !== 'off';
    button.textContent = { on: texts.pushOn, blocked: texts.pushBlocked, off: texts.enablePush, unsupported: '' }[
      state
    ];
    find('toggle-sharing').textContent = isHidden ? texts.share : texts.hide;
  }

  const onClick = (id: string, action: () => void) => find(id).addEventListener('click', action, { signal });
  onClick('miss', () => nudge('miss'));
  onClick('ask', () => nudge('ask'));
  onClick('open-settings', () => {
    renderSettings();
    settings.showModal();
  });
  onClick('close-settings', () => settings.close());
  onClick('enable-push', async () => {
    try {
      await subscribe(vapidKey);
      await sendSubscription();
    } catch (error) {
      console.warn('No se pudieron activar los avisos', error);
      toast(texts.errors.other);
    }
    renderSettings();
  });
  onClick('toggle-sharing', () => {
    // Sin conexión el servidor seguiría mostrando la ubicación: mejor no decir que se ocultó
    if (!isHidden && !connection.send({ type: 'hide' })) {
      toast(texts.errors.other);
      return;
    }
    isHidden = !isHidden;
    localStorage.setItem(HIDDEN, isHidden ? 'yes' : 'no');
    shareLocation();
    renderSettings();
    render();
  });
  confirmOnSecondTap(find<HTMLButtonElement>('leave'), () => connection.send({ type: 'leave' }), signal);

  render();
}

function whereabouts(distance: number | null, bearing: number | null): string {
  return distance === null || bearing === null ? '' : texts.away(formatDistance(distance), cardinal(bearing));
}

function setText(id: string, text: string) {
  const element = find(id);
  if (element.textContent !== text) element.textContent = text;
}
