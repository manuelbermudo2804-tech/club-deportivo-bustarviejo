// Tap to Pay (cobro con tarjeta acercándola al móvil) necesita un componente nativo
// de Stripe Terminal que la app de las tiendas no puede incluir. Por eso este cobro
// no está disponible y se informa al usuario en lugar de romper la página.
export async function collectTerminalMemberPayment() {
  throw new Error('El cobro Tap to Pay no está disponible en la app. Usa el pago con tarjeta online o en efectivo.');
}