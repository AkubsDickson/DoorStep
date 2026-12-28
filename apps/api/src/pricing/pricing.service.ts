import { BadRequestException, Injectable } from '@nestjs/common';
import { CampusService } from '../campus/campus.service';

export type DistanceBand = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
export type SizeBand = 'small' | 'medium' | 'large';

export interface PricingQuoteInput {
  campusId: string;
  pickupPlaceId: string;
  dropoffPlaceId: string;
  sizeBand: SizeBand;
  fragile?: boolean;
  rainMode?: boolean;
  lateNight?: boolean;
  /** Optional explicit walking distance in metres (used by route engine or tests). */
  overrideDistanceMetres?: number;
}

export interface PricingSnapshot {
  pricingVersion: string;
  campusId: string;
  pickupPlaceId: string;
  dropoffPlaceId: string;
  sameBlock: boolean;
  distanceMetres: number;
  estimatedMinutes: number;
  distanceBand: DistanceBand;
  baseFeePesewas: number;
  sizeAddonPesewas: number;
  specialAddonsUncappedPesewas: number;
  specialAddonsAppliedPesewas: number;
  deliveryFeePesewas: number;
  serviceFeePesewas: number;
  stepperEarningPesewas: number;
  doorstepDeliverySharePesewas: number;
  doorstepGrossPesewas: number;
  recipientTotalPesewas: number;
  explanation: string;
}

/**
 * Seeded pilot route distances (metres) for UG Legon corridor.
 * Marked for field verification in Phase 1 campus seed.
 */
const UG_PILOT_ROUTE_METRES: Record<string, number> = {
  'ug-pent-block-b::ug-evandy': 650,
  'ug-pent-block-b::ug-bani': 950,
  'ug-pent-block-b::ug-tf': 1350,
  'ug-pent-block-b::ug-night-market': 700,
  'ug-pent-block-b::ug-bush-canteen': 1400,
  'ug-night-market::ug-evandy': 720,
  'ug-night-market::ug-bani': 850,
  'ug-night-market::ug-tf': 1250,
  'ug-bush-canteen::ug-evandy': 1100,
  'ug-bush-canteen::ug-bani': 1200,
  'ug-bush-canteen::ug-tf': 1650,
  'ug-evandy::ug-bani': 350,
  'ug-evandy::ug-tf': 750,
  'ug-bani::ug-tf': 500,
};

const SERVICE_FEE_PESEWAS = 100; // Locked GH₵1.00
const SPECIAL_ADDONS_CAP_PESEWAS = 300; // PR-08: rain + late + fragile cap GH₵3.00
const MAX_PILOT_DELIVERY_FEE_PESEWAS = 1800; // PR-08: total pilot delivery fee cap GH₵18.00

@Injectable()
export class PricingService {
  private readonly pricingVersion = 'ug-pilot-v1.0';

  constructor(private readonly campusService: CampusService) {}

  private resolveDistanceMetres(
    pickupPlaceId: string,
    dropoffPlaceId: string,
    overrideDistanceMetres?: number,
  ): { sameBlock: boolean; distanceMetres: number } {
    if (pickupPlaceId === dropoffPlaceId) {
      return { sameBlock: true, distanceMetres: 0 };
    }
    if (overrideDistanceMetres !== undefined) {
      if (overrideDistanceMetres < 0) {
        throw new BadRequestException('Distance cannot be negative.');
      }
      return { sameBlock: false, distanceMetres: Math.round(overrideDistanceMetres) };
    }
    const direct = UG_PILOT_ROUTE_METRES[`${pickupPlaceId}::${dropoffPlaceId}`];
    if (direct !== undefined) {
      return { sameBlock: false, distanceMetres: direct };
    }
    const reverse = UG_PILOT_ROUTE_METRES[`${dropoffPlaceId}::${pickupPlaceId}`];
    if (reverse !== undefined) {
      return { sameBlock: false, distanceMetres: reverse };
    }
    // Fallback within pilot corridor if pair not yet timed
    return { sameBlock: false, distanceMetres: 950 };
  }

  private resolveBandAndBaseFee(
    sameBlock: boolean,
    distanceMetres: number,
  ): { band: DistanceBand; baseFeePesewas: number } {
    if (sameBlock) return { band: 'A', baseFeePesewas: 300 };
    if (distanceMetres <= 400) return { band: 'B', baseFeePesewas: 400 };
    if (distanceMetres <= 800) return { band: 'C', baseFeePesewas: 500 };
    if (distanceMetres <= 1200) return { band: 'D', baseFeePesewas: 600 };
    if (distanceMetres <= 1800) return { band: 'E', baseFeePesewas: 800 };
    if (distanceMetres <= 2500) return { band: 'F', baseFeePesewas: 1000 };
    if (distanceMetres <= 3500) return { band: 'G', baseFeePesewas: 1200 };
    throw new BadRequestException(
      'Route exceeds 3,500m pilot distance limit (Band H requires Operations manual quote).',
    );
  }

  private resolveSizeAddonPesewas(sizeBand: SizeBand): number {
    switch (sizeBand) {
      case 'small':
        return 0;
      case 'medium':
        return 200; // GH₵2.00
      case 'large':
        return 400; // GH₵4.00
    }
  }

  calculateQuote(input: PricingQuoteInput): PricingSnapshot {
    const pickup = this.campusService.getPlaceById(input.pickupPlaceId);
    const dropoff = this.campusService.getPlaceById(input.dropoffPlaceId);
    if (!pickup || pickup.campusId !== input.campusId) {
      throw new BadRequestException('Invalid pickup place for campus.');
    }
    if (!dropoff || dropoff.campusId !== input.campusId) {
      throw new BadRequestException('Invalid drop-off place for campus.');
    }
    if (dropoff.status !== 'active') {
      throw new BadRequestException('Drop-off place is not active in the current pilot corridor.');
    }

    const { sameBlock, distanceMetres } = this.resolveDistanceMetres(
      input.pickupPlaceId,
      input.dropoffPlaceId,
      input.overrideDistanceMetres,
    );
    const { band, baseFeePesewas } = this.resolveBandAndBaseFee(sameBlock, distanceMetres);
    const sizeAddonPesewas = this.resolveSizeAddonPesewas(input.sizeBand);

    const fragilePesewas = input.fragile ? 100 : 0;
    const rainPesewas = input.rainMode ? 150 : 0;
    const latePesewas = input.lateNight ? 100 : 0;
    const specialAddonsUncappedPesewas = fragilePesewas + rainPesewas + latePesewas;
    const specialAddonsAppliedPesewas = Math.min(
      specialAddonsUncappedPesewas,
      SPECIAL_ADDONS_CAP_PESEWAS,
    );

    const deliveryFeePesewas = baseFeePesewas + sizeAddonPesewas + specialAddonsAppliedPesewas;
    if (deliveryFeePesewas > MAX_PILOT_DELIVERY_FEE_PESEWAS) {
      throw new BadRequestException(
        'Delivery fee exceeds GH₵18.00 pilot cap (PR-08). Split order or contact Operations.',
      );
    }

    // PR-04: integer pesewa arithmetic, half-pesewa rounded UP in Stepper's favour
    const stepperEarningPesewas = Math.floor((deliveryFeePesewas * 95 + 50) / 100);
    const doorstepDeliverySharePesewas = deliveryFeePesewas - stepperEarningPesewas;
    const doorstepGrossPesewas = doorstepDeliverySharePesewas + SERVICE_FEE_PESEWAS;
    const recipientTotalPesewas = deliveryFeePesewas + SERVICE_FEE_PESEWAS;

    // Estimated walking minutes at ~75m/min + 3 min handover buffer
    const estimatedMinutes = sameBlock ? 4 : Math.max(5, Math.ceil(distanceMetres / 75) + 3);

    const explanation =
      `Band ${band} (${sameBlock ? 'intra-block' : `${distanceMetres}m`}): ` +
      `Delivery GH₵${(deliveryFeePesewas / 100).toFixed(2)} + ` +
      `Doorstep service GH₵1.00 = GH₵${(recipientTotalPesewas / 100).toFixed(2)}. ` +
      `Stepper earns GH₵${(stepperEarningPesewas / 100).toFixed(2)} (95% of delivery fee).`;

    return {
      pricingVersion: this.pricingVersion,
      campusId: input.campusId,
      pickupPlaceId: input.pickupPlaceId,
      dropoffPlaceId: input.dropoffPlaceId,
      sameBlock,
      distanceMetres,
      estimatedMinutes,
      distanceBand: band,
      baseFeePesewas,
      sizeAddonPesewas,
      specialAddonsUncappedPesewas,
      specialAddonsAppliedPesewas,
      deliveryFeePesewas,
      serviceFeePesewas: SERVICE_FEE_PESEWAS,
      stepperEarningPesewas,
      doorstepDeliverySharePesewas,
      doorstepGrossPesewas,
      recipientTotalPesewas,
      explanation,
    };
  }
}
