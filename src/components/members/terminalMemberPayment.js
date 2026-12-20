import { Capacitor } from '@capacitor/core';
import { base44 } from '@/api/base44Client';
import {
  StripeTerminal,
  TerminalConnectTypes,
  TerminalEventsEnum,
} from '@capacitor-community/stripe-terminal';

let tokenListenerPromise = null;
let initializePromise = null;
let initializedMode = null;
let requestedMode = false;

export function isTerminalNativePlatform() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

async function ensureTerminalInitialized(isTest) {
  if (!isTerminalNativePlatform()) {
    throw new Error('Tap to Pay solo está disponible en la aplicación privada Android del club.');
  }
  if (initializedMode !== null && initializedMode !== isTest) {
    throw new Error('Stripe Terminal ya está inicializado en otro modo. Cierra y vuelve a abrir la aplicación.');
  }

  requestedMode = isTest;
  if (!tokenListenerPromise) {
    tokenListenerPromise = StripeTerminal.addListener(
      TerminalEventsEnum.RequestedConnectionToken,
      async () => {
        const { data, error } = await base44.functions.invoke('terminalConnectionToken', {
          is_test: requestedMode,
        });
        if (error || !data?.secret) {
          throw new Error(data?.error || error?.message || 'No se pudo obtener el token seguro de Stripe.');
        }
        await StripeTerminal.setConnectionToken({ token: data.secret });
      },
    );
  }

  await tokenListenerPromise;

  if (!initializePromise) {
    initializePromise = StripeTerminal.initialize({ isTest })
      .then(() => {
        initializedMode = isTest;
      })
      .catch((error) => {
        initializePromise = null;
        throw error;
      });
  }
  await initializePromise;
}

export async function collectTerminalMemberPayment({ clientSecret, locationId, isTest, onStatus }) {
  if (!clientSecret || !locationId) {
    throw new Error('Stripe no ha devuelto los datos necesarios para iniciar el cobro.');
  }

  await ensureTerminalInitialized(isTest === true);
  let connected = false;

  try {
    onStatus?.('Buscando Tap to Pay en este móvil…');
    const discovery = await StripeTerminal.discoverReaders({
      type: TerminalConnectTypes.TapToPay,
      locationId,
    });
    const readers = discovery?.readers || [];
    if (!readers.length) {
      throw new Error('No se ha encontrado Tap to Pay. Comprueba el NFC, la ubicación y los requisitos de seguridad del móvil.');
    }

    onStatus?.('Conectando con Stripe Terminal…');
    await StripeTerminal.connectReader({ reader: readers[0] });
    connected = true;

    onStatus?.('Acerca la tarjeta al móvil para realizar el pago…');
    await StripeTerminal.collectPaymentMethod({ paymentIntent: clientSecret });

    onStatus?.('Confirmando el pago con Stripe…');
    await StripeTerminal.confirmPaymentIntent();
    return { confirmedByTerminal: true };
  } finally {
    if (connected) {
      try {
        await StripeTerminal.disconnectReader();
      } catch (error) {
        console.warn('[TapToPay] No se pudo desconectar el lector:', error?.message || error);
      }
    }
  }
}
