export interface WearableImportPayload {
  steps?: number;
  activeMinutes?: number;
  caloriesBurned?: number;
  sleepHours?: number;
  avgHeartRate?: number;
  weightKg?: number;
  wearableSource: string;
}

interface BluetoothRemoteGATTCharacteristicLike {
  value?: DataView;
  startNotifications: () => Promise<unknown>;
  addEventListener: (type: string, listener: (ev: Event) => void) => void;
}

interface BluetoothDeviceLike {
  name?: string;
  gatt?: {
    connect: () => Promise<{
      getPrimaryService: (uuid: string) => Promise<{
        getCharacteristic: (uuid: string) => Promise<BluetoothRemoteGATTCharacteristicLike>;
      }>;
    }>;
    disconnect: () => void;
  };
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function parseHeartRateMeasurement(value: DataView): number {
  const flags = value.getUint8(0);
  const is16Bit = (flags & 0x01) !== 0;
  return is16Bit ? value.getUint16(1, true) : value.getUint8(1);
}

export async function connectBleHeartRateMonitor(
  onBpm: (bpm: number) => void
): Promise<{ deviceName: string; disconnect: () => void }> {
  const nav = navigator as unknown as {
    bluetooth?: {
      requestDevice: (options: {
        filters: { services: string[] }[];
        optionalServices?: string[];
      }) => Promise<BluetoothDeviceLike>;
    };
  };

  if (!nav.bluetooth) {
    throw new Error('Web Bluetooth is not supported in this browser. Try Chrome or Edge over HTTPS.');
  }

  const device = await nav.bluetooth.requestDevice({
    filters: [{ services: ['heart_rate'] }],
    optionalServices: ['battery_service'],
  });

  if (!device.gatt) {
    throw new Error('Selected wearable does not expose GATT telemetry.');
  }

  const server = await device.gatt.connect();
  const service = await server.getPrimaryService('heart_rate');
  const characteristic = await service.getCharacteristic('heart_rate_measurement');

  await characteristic.startNotifications();
  characteristic.addEventListener('characteristicvaluechanged', (event) => {
    const target = event.target as unknown as BluetoothRemoteGATTCharacteristicLike;
    if (target.value) {
      const bpm = parseHeartRateMeasurement(target.value);
      if (bpm > 25 && bpm < 240) {
        onBpm(bpm);
      }
    }
  });

  return {
    deviceName: device.name || 'BLE Heart Rate Monitor',
    disconnect: () => {
      try {
        device.gatt?.disconnect();
      } catch {
        // Ignore disconnect cleanup error
      }
    },
  };
}

/**
 * Parses CSV or JSON activity exports from Apple Health, Fitbit, Garmin, or Google Fit.
 */
export function parseWearableExportFile(
  fileName: string,
  rawContent: string
): WearableImportPayload {
  const lower = fileName.toLowerCase();
  const trimmed = rawContent.trim();

  if (lower.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const record = Array.isArray(parsed)
      ? (parsed[parsed.length - 1] as Record<string, unknown>)
      : (parsed as Record<string, unknown>);

    if (!record || typeof record !== 'object') {
      throw new Error('JSON file did not contain an activity object.');
    }

    const pickNum = (...keys: string[]): number | undefined => {
      for (const k of keys) {
        const val = record[k];
        if (typeof val === 'number' && Number.isFinite(val)) return val;
        if (typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val))) {
          return Number(val);
        }
      }
      return undefined;
    };

    return {
      steps: pickNum('steps', 'stepCount', 'totalSteps'),
      activeMinutes: pickNum('activeMinutes', 'minutesFairlyActive', 'active_minutes'),
      caloriesBurned: pickNum('caloriesBurned', 'caloriesOut', 'activeCalories', 'calories'),
      sleepHours: pickNum('sleepHours', 'sleep_hours', 'hoursAsleep'),
      avgHeartRate: pickNum('avgHeartRate', 'restingHeartRate', 'heartRate'),
      weightKg: pickNum('weightKg', 'weight'),
      wearableSource: `File Sync (${fileName.slice(0, 32)})`,
    };
  }

  // CSV parser (supports header + latest data row)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one activity row.');
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/["']/g, ''));
  const values = lines[lines.length - 1].split(',').map((v) => v.trim().replace(/["']/g, ''));

  const findCol = (...candidates: string[]): number | undefined => {
    for (const c of candidates) {
      const idx = headers.findIndex((h) => h.includes(c));
      if (idx !== -1 && values[idx] !== undefined && values[idx] !== '') {
        const num = Number(values[idx]);
        if (Number.isFinite(num)) return num;
      }
    }
    return undefined;
  };

  return {
    steps: findCol('step'),
    activeMinutes: findCol('active_min', 'activemin', 'minutes'),
    caloriesBurned: findCol('calor', 'kcal', 'energy'),
    sleepHours: findCol('sleep'),
    avgHeartRate: findCol('heart', 'bpm', 'hr'),
    weightKg: findCol('weight'),
    wearableSource: `CSV Sync (${fileName.slice(0, 32)})`,
  };
}
