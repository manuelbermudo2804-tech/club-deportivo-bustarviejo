import { sameSeason } from "@/lib/sameSeason";
/**
 * Helper centralizado para cálculo de estados de pago
 * USAR EN TODOS LOS DASHBOARDS para consistencia
 */

/** Importe efectivamente cobrado. Compatible con pagos antiguos sin importe_cobrado. */
export function getPaymentCollected(payment) {
  if (!payment) return 0;
  const total = Math.max(0, Number(payment.cantidad) || 0);
  // El estado Pagado mantiene compatibilidad con todos los registros históricos.
  if (payment.estado === "Pagado") return total;
  if (payment.importe_cobrado !== undefined && payment.importe_cobrado !== null) {
    return Math.max(0, Math.min(total, Number(payment.importe_cobrado) || 0));
  }
  return 0;
}

/** Saldo pendiente de una cuota, sin alterar el importe original. */
export function getPaymentOutstanding(payment) {
  return Math.max(0, Number(payment?.cantidad || 0) - getPaymentCollected(payment));
}

/**
 * Calcula si un pago está vencido basándose en su mes y estado
 */
export function isPaymentOverdue(payment, customPlans = []) {
  if (payment.estado !== "Pendiente") return false;

  const now = new Date();

  // Helper: obtener año de inicio de la temporada ("2024/2025" o "2024-2025")
  const getSeasonStartYear = (temporada) => {
    if (!temporada || typeof temporada !== 'string') return now.getFullYear();
    const match = temporada.match(/(\d{4})[/\-]/);
    return match ? parseInt(match[1], 10) : now.getFullYear();
  };

  // Fechas límite por mes basadas en la TEMPORADA del pago
  const startYear = getSeasonStartYear(payment.temporada);
  const monthDeadlines = {
    "Junio": new Date(startYear, 5, 30),
    "Septiembre": new Date(startYear, 8, 15),
    "Diciembre": new Date(startYear, 11, 15)
  };

  // Los planes especiales usan la fecha individual configurada en cada cuota.
  if ((payment.tipo_pago || '').toLowerCase().includes('plan especial')) {
    const plan = customPlans.find(item =>
      (payment.plan_especial_id && item.id === payment.plan_especial_id) ||
      (!payment.plan_especial_id && item.jugador_id === payment.jugador_id && sameSeason(item.temporada, payment.temporada))
    );
    const cuotaNumber = Number(String(payment.mes || '').match(/\d+/)?.[0]);
    const cuota = plan?.cuotas?.find(item => Number(item.numero) === cuotaNumber);
    if (!cuota?.fecha_vencimiento) return false;
    return now > new Date(cuota.fecha_vencimiento);
  }

  // Caso especial: Pago Único (ignora meses estándar)
  const tipo = (payment.tipo_pago || '').toLowerCase();
  if (tipo.includes('único') || tipo.includes('unico')) {
    const startYear = getSeasonStartYear(payment.temporada);

    // Si la creación del pago es después de junio, vencer en 7 días
    const created = payment.created_date ? new Date(payment.created_date) : now;
    const createdMonth = created.getMonth() + 1; // 1-12
    if (createdMonth >= 7) {
      const uniqueDeadlineLate = new Date(created);
      uniqueDeadlineLate.setDate(uniqueDeadlineLate.getDate() + 7);
      return now > uniqueDeadlineLate;
    }

    // Si no, vence el 30 de junio del año inicial de la temporada
    const uniqueDeadline = new Date(startYear, 5, 30);
    return now > uniqueDeadline;
  }

  // Caso estándar por mes (Junio/Sep/Dic)
  const deadline = monthDeadlines[payment.mes];
  if (!deadline) return false;
  return now > deadline;
}

/**
 * Obtiene el plan de pago activo de un jugador (si existe)
 */
export function getActiveCustomPlan(jugadorId, customPlans, temporada) {
  if (!customPlans || customPlans.length === 0) return null;

  // Normalizar temporada para comparar sin importar si usa guiones o barras
  // ("2026-2027" vs "2026/2027")
  const normSeason = (t) => (t ? String(t).replace(/-/g, "/").trim() : "");
  const target = normSeason(temporada);

  return customPlans.find(plan =>
    plan.jugador_id === jugadorId &&
    plan.estado === "Activo" &&
    (!target || normSeason(plan.temporada) === target)
  );
}

/**
 * Calcula cuántas cuotas debe tener un jugador
 * Considera: plan especial > pago único > tres meses estándar
 */
export function getExpectedPaymentsCount(jugadorId, payments, customPlans, temporada) {
  // 1. Verificar si tiene plan especial activo
  const customPlan = getActiveCustomPlan(jugadorId, customPlans, temporada);
  if (customPlan) {
    return customPlan.cuotas?.length || customPlan.numero_cuotas || 0;
  }
  
  // 2. Verificar si tiene pago único
  const playerPayments = payments.filter(p => 
    p.jugador_id === jugadorId &&
    (!temporada || sameSeason(p.temporada, temporada)) &&
    p.is_deleted !== true &&
    p.estado !== "Anulado"
  );
  
  const hasPagoUnico = playerPayments.some(p => 
    p.tipo_pago === "Único" || p.tipo_pago === "único"
  );
  
  if (hasPagoUnico) return 1;
  
  // 3. Por defecto: 3 cuotas
  return 3;
}

/**
 * Calcula cuántas cuotas están pendientes para un jugador
 * Considera planes especiales, pago único y tres meses
 */
export function getPendingPaymentsCount(jugadorId, payments, customPlans, temporada) {
  // 1. Verificar si tiene plan especial activo
  const customPlan = getActiveCustomPlan(jugadorId, customPlans, temporada);
  if (customPlan && customPlan.cuotas) {
    const cuotasPendientes = customPlan.cuotas.filter(c => c.pagada !== true);
    return cuotasPendientes.length;
  }
  
  // 2. Lógica estándar
  const playerPayments = payments.filter(p => 
    p.jugador_id === jugadorId &&
    (!temporada || sameSeason(p.temporada, temporada)) &&
    p.is_deleted !== true &&
    p.estado !== "Anulado"
  );
  
  const hasPagoUnico = playerPayments.some(p => 
    p.tipo_pago === "Único" || p.tipo_pago === "único"
  );
  
  if (hasPagoUnico) {
    const pagoUnico = playerPayments.find(p => p.tipo_pago === "Único" || p.tipo_pago === "único");
    return pagoUnico?.estado === "Pendiente" ? 1 : 0;
  }
  
  // Tres meses: contar cuántos faltan
  const pagadosORevision = playerPayments.filter(p => 
    p.estado === "Pagado" || p.estado === "En revisión"
  ).length;
  
  return Math.max(0, 3 - pagadosORevision);
}

/**
 * Calcula estadísticas de pagos para una lista de jugadores
 * Retorna: { pendingPayments, overduePayments, paymentsInReview }
 */
export function calculatePaymentStats(allPayments, playerIds, customPlans = []) {
  let pendingPayments = 0;
  let overduePayments = 0;
  let paymentsInReview = 0;
  
  playerIds.forEach(jugadorId => {
    const playerPayments = allPayments.filter(p => p.jugador_id === jugadorId && p.is_deleted !== true);
    
    // Verificar si tiene plan especial
    const customPlan = getActiveCustomPlan(jugadorId, customPlans);
    
    if (customPlan && customPlan.cuotas) {
      // PLAN ESPECIAL: Solo contar cuotas del plan
      // Filtrar pagos del plan y eliminar duplicados por mes
      const planPayments = playerPayments.filter(p => p.tipo_pago === "Plan Especial");
      const seen = new Set();
      const uniquePlanPayments = planPayments.filter(p => {
        if (seen.has(p.mes)) return false;
        seen.add(p.mes);
        return true;
      });
      
      // Contar pendientes y en revisión
      uniquePlanPayments.forEach(p => {
        if (p.estado === "Pendiente") {
          if (isPaymentOverdue(p, customPlans)) {
            overduePayments++;
          } else {
            pendingPayments++;
          }
        } else if (p.estado === "En revisión") {
          paymentsInReview++;
        }
      });
    } else {
      // Verificar si tiene pago único
      const hasPagoUnico = playerPayments.some(p => 
        p.tipo_pago === "Único" || p.tipo_pago === "único"
      );
      
      if (hasPagoUnico) {
        // PAGO ÚNICO: Solo contar el pago único
        const pagoUnico = playerPayments.find(p => p.tipo_pago === "Único" || p.tipo_pago === "único");
        if (pagoUnico) {
          if (pagoUnico.estado === "Pendiente") {
            if (isPaymentOverdue(pagoUnico)) {
              overduePayments++;
            } else {
              pendingPayments++;
            }
          } else if (pagoUnico.estado === "En revisión") {
            paymentsInReview++;
          }
        }
      } else {
        // TRES MESES: contar pagos pendientes
        playerPayments.forEach(p => {
          if (p.estado === "Pendiente") {
            if (isPaymentOverdue(p, customPlans)) {
              overduePayments++;
            } else {
              pendingPayments++;
            }
          } else if (p.estado === "En revisión") {
            paymentsInReview++;
          }
        });
      }
    }
  });
  
  return {
    pendingPayments,
    overduePayments,
    paymentsInReview,
  };
}