import { Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export interface CampusRecord {
  id: string;
  code: string;
  name: string;
  shortName: string;
  city: string;
  countryCode: string;
  timezone: string;
  status: 'planned' | 'pilot' | 'live' | 'paused';
  operatingStart: string;
  operatingEnd: string;
}

export interface ZoneRecord {
  id: string;
  campusId: string;
  code: string;
  name: string;
  status: 'active' | 'inactive' | 'paused';
  needsFieldVerification: boolean;
}

export interface PlaceRecord {
  id: string;
  campusId: string;
  zoneId: string;
  code: string;
  name: string;
  aliases: string[];
  placeType:
    | 'hall'
    | 'hostel'
    | 'block'
    | 'vendor_cluster'
    | 'lecture_area'
    | 'library'
    | 'gate'
    | 'porter_lodge'
    | 'market'
    | 'other';
  publicMeetingPoint: string;
  accessNotes: string;
  latitude: number | null;
  longitude: number | null;
  isPublicMeetpoint: boolean;
  needsFieldVerification: boolean;
  status: 'active' | 'inactive' | 'suspended';
}

export interface ZonePriceRecord {
  id: string;
  campusId: string;
  fromZoneId: string;
  toZoneId: string;
  baseFeePesewas: number;
  minFeePesewas: number;
  maxFeePesewas: number;
  reason: string;
}

@Injectable()
export class CampusService implements OnModuleInit {
  private readonly campuses = new Map<string, CampusRecord>();
  private readonly zones = new Map<string, ZoneRecord>();
  private readonly places = new Map<string, PlaceRecord>();
  private readonly zonePrices = new Map<string, ZonePriceRecord>();

  constructor(@Optional() private readonly databaseService?: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    this.seedUgLegonPilot();
    if (this.databaseService?.isConfigured()) {
      await this.syncSeedToPostgres();
    }
  }

  /**
   * Idempotently persists seeded UG Legon campuses, zones, places, and zone_prices
   * into PostgreSQL using ON CONFLICT DO UPDATE.
   */
  async syncSeedToPostgres(): Promise<void> {
    if (!this.databaseService?.isConfigured()) return;
    try {
      const campusUuidByLocalId = new Map<string, string>();
      for (const c of this.campuses.values()) {
        const res = await this.databaseService.query<{ id: string }>(
          `INSERT INTO campuses (code, name, short_name, city, country_code, timezone, status, operating_start, operating_end, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
           ON CONFLICT (code) DO UPDATE SET
             name = EXCLUDED.name,
             short_name = EXCLUDED.short_name,
             status = EXCLUDED.status,
             operating_start = EXCLUDED.operating_start,
             operating_end = EXCLUDED.operating_end,
             updated_at = NOW()
           RETURNING id`,
          [c.code, c.name, c.shortName, c.city, c.countryCode, c.timezone, c.status, c.operatingStart, c.operatingEnd],
        );
        campusUuidByLocalId.set(c.id, res.rows[0].id);
      }

      const zoneUuidByLocalId = new Map<string, string>();
      for (const z of this.zones.values()) {
        const campusUuid = campusUuidByLocalId.get(z.campusId);
        if (!campusUuid) continue;
        const res = await this.databaseService.query<{ id: string }>(
          `INSERT INTO zones (campus_id, code, name, status, needs_field_verification, updated_at)
           VALUES ($1, $2, $3, $4, $5, NOW())
           ON CONFLICT (campus_id, code) DO UPDATE SET
             name = EXCLUDED.name,
             status = EXCLUDED.status,
             needs_field_verification = EXCLUDED.needs_field_verification,
             updated_at = NOW()
           RETURNING id`,
          [campusUuid, z.code, z.name, z.status, z.needsFieldVerification],
        );
        zoneUuidByLocalId.set(z.id, res.rows[0].id);
      }

      for (const p of this.places.values()) {
        const campusUuid = campusUuidByLocalId.get(p.campusId);
        const zoneUuid = zoneUuidByLocalId.get(p.zoneId);
        if (!campusUuid || !zoneUuid) continue;
        await this.databaseService.query(
          `INSERT INTO places (campus_id, zone_id, code, name, aliases, place_type, public_meeting_point, access_notes, is_public_meetpoint, needs_field_verification, status, updated_at)
           VALUES ($1, $2, $3, $4, $5::text[], $6, $7, $8, $9, $10, $11, NOW())
           ON CONFLICT (campus_id, code) DO UPDATE SET
             zone_id = EXCLUDED.zone_id,
             name = EXCLUDED.name,
             aliases = EXCLUDED.aliases,
             public_meeting_point = EXCLUDED.public_meeting_point,
             access_notes = EXCLUDED.access_notes,
             needs_field_verification = EXCLUDED.needs_field_verification,
             status = EXCLUDED.status,
             updated_at = NOW()`,
          [
            campusUuid,
            zoneUuid,
            p.code,
            p.name,
            p.aliases,
            p.placeType,
            p.publicMeetingPoint,
            p.accessNotes,
            p.isPublicMeetpoint,
            p.needsFieldVerification,
            p.status,
          ],
        );
      }

      for (const zp of this.zonePrices.values()) {
        const campusUuid = campusUuidByLocalId.get(zp.campusId);
        const fromUuid = zoneUuidByLocalId.get(zp.fromZoneId);
        const toUuid = zoneUuidByLocalId.get(zp.toZoneId);
        if (!campusUuid || !fromUuid || !toUuid) continue;
        const existing = await this.databaseService.query<{ id: string }>(
          'SELECT id FROM zone_prices WHERE campus_id = $1 AND from_zone_id = $2 AND to_zone_id = $3 LIMIT 1',
          [campusUuid, fromUuid, toUuid],
        );
        if (existing.rows.length === 0) {
          await this.databaseService.query(
            `INSERT INTO zone_prices (campus_id, from_zone_id, to_zone_id, base_fee_pesewas, min_fee_pesewas, max_fee_pesewas, reason, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'system:seed')`,
            [campusUuid, fromUuid, toUuid, zp.baseFeePesewas, zp.minFeePesewas, zp.maxFeePesewas, zp.reason],
          );
        }
      }
    } catch {
      // Tables may not be migrated yet in early boot
    }
  }

  /**
   * Idempotent University of Ghana, Legon pilot seed.
   * Coordinates remain null and needsFieldVerification=true until field-verified by Dickson.
   */
  seedUgLegonPilot(): { campuses: number; zones: number; places: number; zonePrices: number } {
    const ugCampus: CampusRecord = {
      id: 'ug-legon',
      code: 'UG_LEGON',
      name: 'University of Ghana, Legon',
      shortName: 'UG Legon',
      city: 'Accra',
      countryCode: 'GH',
      timezone: 'Africa/Accra',
      status: 'pilot',
      operatingStart: '07:00',
      operatingEnd: '23:00',
    };
    this.campuses.set(ugCampus.id, ugCampus);

    const seedZones: ZoneRecord[] = [
      {
        id: 'ug-north-pilot',
        campusId: ugCampus.id,
        code: 'north_pilot',
        name: 'Pent, Evandy, Bani & TF Pilot Corridor',
        status: 'active',
        needsFieldVerification: true,
      },
      {
        id: 'ug-market-pilot',
        campusId: ugCampus.id,
        code: 'market_pilot',
        name: 'Night Market & Bush Canteen Vendors',
        status: 'active',
        needsFieldVerification: true,
      },
      {
        id: 'ug-traditional-halls',
        campusId: ugCampus.id,
        code: 'C1_traditional_halls',
        name: 'Traditional Halls (Expansion)',
        status: 'inactive',
        needsFieldVerification: true,
      },
      {
        id: 'ug-academic-core',
        campusId: ugCampus.id,
        code: 'C2_academic_core',
        name: 'Academic Core (Expansion)',
        status: 'inactive',
        needsFieldVerification: true,
      },
    ];
    for (const zone of seedZones) {
      this.zones.set(`${zone.campusId}:${zone.code}`, zone);
    }

    const seedPlaces: PlaceRecord[] = [
      {
        id: 'ug-pent-block-b',
        campusId: ugCampus.id,
        zoneId: 'ug-north-pilot',
        code: 'UG_PENT_BLOCK_B',
        name: 'Pentagon (Pent) — Block B',
        aliases: ['Pent Block B', 'African Union Hall Block B', 'Freshspoon'],
        placeType: 'block',
        publicMeetingPoint: 'Pent Block B entrance',
        accessNotes: 'Freshspoon anchor vendor location. Confirm porter/gate rules on site.',
        latitude: null,
        longitude: null,
        isPublicMeetpoint: true,
        needsFieldVerification: true,
        status: 'active',
      },
      {
        id: 'ug-evandy',
        campusId: ugCampus.id,
        zoneId: 'ug-north-pilot',
        code: 'UG_EVANDY',
        name: 'Evandy Hostel',
        aliases: ['Evandy'],
        placeType: 'hostel',
        publicMeetingPoint: 'Evandy entrance',
        accessNotes: 'Confirm porter/gate rules on site.',
        latitude: null,
        longitude: null,
        isPublicMeetpoint: true,
        needsFieldVerification: true,
        status: 'active',
      },
      {
        id: 'ug-bani',
        campusId: ugCampus.id,
        zoneId: 'ug-north-pilot',
        code: 'UG_BANI',
        name: 'Bani Hostel',
        aliases: ['Bani'],
        placeType: 'hostel',
        publicMeetingPoint: 'Bani entrance',
        accessNotes: 'Confirm porter/gate rules on site.',
        latitude: null,
        longitude: null,
        isPublicMeetpoint: true,
        needsFieldVerification: true,
        status: 'active',
      },
      {
        id: 'ug-tf',
        campusId: ugCampus.id,
        zoneId: 'ug-north-pilot',
        code: 'UG_TF',
        name: 'TF (James Topp Nelson Yankah Hall)',
        aliases: ['TF', 'TF Hostel', 'Topp Nelson'],
        placeType: 'hostel',
        publicMeetingPoint: 'TF entrance',
        accessNotes: 'Confirm porter/gate rules on site.',
        latitude: null,
        longitude: null,
        isPublicMeetpoint: true,
        needsFieldVerification: true,
        status: 'active',
      },
      {
        id: 'ug-night-market',
        campusId: ugCampus.id,
        zoneId: 'ug-market-pilot',
        code: 'UG_NIGHT_MARKET',
        name: 'Night Market',
        aliases: ['Night Market'],
        placeType: 'market',
        publicMeetingPoint: 'Night Market agreed pickup point',
        accessNotes: 'Confirm vendor pickup point with vendors.',
        latitude: null,
        longitude: null,
        isPublicMeetpoint: true,
        needsFieldVerification: true,
        status: 'active',
      },
      {
        id: 'ug-bush-canteen',
        campusId: ugCampus.id,
        zoneId: 'ug-market-pilot',
        code: 'UG_BUSH_CANTEEN',
        name: 'Bush Canteen',
        aliases: ['Bush Canteen'],
        placeType: 'market',
        publicMeetingPoint: 'Bush Canteen agreed pickup point',
        accessNotes: 'Confirm vendor pickup point with vendors.',
        latitude: null,
        longitude: null,
        isPublicMeetpoint: true,
        needsFieldVerification: true,
        status: 'active',
      },
      {
        id: 'ug-balme-library',
        campusId: ugCampus.id,
        zoneId: 'ug-academic-core',
        code: 'UG_BALME_LIBRARY',
        name: 'Balme Library',
        aliases: ['Balme'],
        placeType: 'library',
        publicMeetingPoint: 'Balme Library main entrance',
        accessNotes: 'Expansion place — inactive until pilot exit criteria met.',
        latitude: null,
        longitude: null,
        isPublicMeetpoint: true,
        needsFieldVerification: true,
        status: 'inactive',
      },
    ];
    for (const place of seedPlaces) {
      this.places.set(`${place.campusId}:${place.code}`, place);
    }

    const seedPrices: ZonePriceRecord[] = [
      {
        id: 'zp-north-intra',
        campusId: ugCampus.id,
        fromZoneId: 'ug-north-pilot',
        toZoneId: 'ug-north-pilot',
        baseFeePesewas: 300, // GH₵3.00 intra-block minimum
        minFeePesewas: 300,
        maxFeePesewas: 600,
        reason: 'Approved Part 2 pilot default: GH₵3.00 intra-block, GH₵4–6 within north corridor',
      },
      {
        id: 'zp-market-to-north',
        campusId: ugCampus.id,
        fromZoneId: 'ug-market-pilot',
        toZoneId: 'ug-north-pilot',
        baseFeePesewas: 600, // GH₵6.00 standard market-to-hostel
        minFeePesewas: 500,
        maxFeePesewas: 1000,
        reason: 'Approved Part 2 pilot default: Night Market / Bush Canteen to pilot hostels',
      },
    ];
    for (const zp of seedPrices) {
      this.zonePrices.set(`${zp.campusId}:${zp.fromZoneId}:${zp.toZoneId}`, zp);
    }

    return {
      campuses: this.campuses.size,
      zones: this.zones.size,
      places: this.places.size,
      zonePrices: this.zonePrices.size,
    };
  }

  listCampuses(): CampusRecord[] {
    return Array.from(this.campuses.values());
  }

  listZones(campusId: string): ZoneRecord[] {
    return Array.from(this.zones.values()).filter((z) => z.campusId === campusId);
  }

  listPlaces(campusId: string, query?: string, type?: string): PlaceRecord[] {
    const q = query?.trim().toLowerCase();
    return Array.from(this.places.values()).filter((p) => {
      if (p.campusId !== campusId) return false;
      if (type && p.placeType !== type) return false;
      if (q) {
        const hay = `${p.name} ${p.aliases.join(' ')} ${p.publicMeetingPoint}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getPlaceById(placeId: string): PlaceRecord | undefined {
    return Array.from(this.places.values()).find((p) => p.id === placeId);
  }
}
