/**
 * Canonical locked-rule money fixtures in integer pesewas.
 * Source of truth: AGENTS.md & docs/DOORSTEP_MASTER_PACK.md Part 2 Section 5.4.
 */
export const LOCKED_MONEY_FIXTURES = {
  serviceFeePesewas: 100, // GH₵1.00
  stepperShareBasisPoints: 9500, // 95%
  intraBlockExample: {
    deliveryFeePesewas: 300, // GH₵3.00
    serviceFeePesewas: 100, // GH₵1.00
    recipientTotalPesewas: 400, // GH₵4.00
    stepperEarningPesewas: 285, // GH₵2.85
    doorstepDeliverySharePesewas: 15, // GH₵0.15
    doorstepGrossPesewas: 115, // GH₵1.15
  },
  averageDeliveryExample: {
    deliveryFeePesewas: 600, // GH₵6.00
    serviceFeePesewas: 100, // GH₵1.00
    recipientTotalPesewas: 700, // GH₵7.00
    stepperEarningPesewas: 570, // GH₵5.70
    doorstepDeliverySharePesewas: 30, // GH₵0.30
    doorstepGrossPesewas: 130, // GH₵1.30
  },
} as const;
