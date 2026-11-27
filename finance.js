/* Mensualidad por amortización. Crédito bancario: tasa anual del cotizador (data.js → credito.tasaAnual = 15).
   Convenios Lomelí: 3% mensual = 36 anual (data.js → convenios.tasaMensual × 12). */
function lomeliPayment(price, percent, months, annualRate = 15) {
  if (![price, percent, months, annualRate].every(Number.isFinite) || price <= 0 || percent < 0 || percent > 100 || months <= 0 || annualRate < 0) throw new Error('Condiciones inválidas');
  const down = price * percent / 100, principal = price - down, rate = annualRate / 1200;
  const payment = rate === 0 ? principal / months : principal * rate / (1 - Math.pow(1 + rate, -months));
  return {down, principal, payment, months, percent, annualRate};
}
