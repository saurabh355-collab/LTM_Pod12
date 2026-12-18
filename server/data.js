const seedOrders = [
  {
    id: 'ORD-80421', customer: 'Maya Patel', placedAt: '2026-12-17T09:18:00.000Z', priority: 'Express', status: 'PICKING', station: 'ST-04',
    item: { sku: 'SSD-NVME-128-BLK', name: 'NovaDrive Portable SSD', variant: '128 GB · Midnight black', variantKey: '128GB-MIDNIGHT-BLACK', bin: 'A-03-14', imageLabel: 'SSD' },
    pickedSku: 'SSD-NVME-64-BLK', scannedSku: 'SSD-NVME-64-BLK', scannedAt: '2026-12-17T09:24:00.000Z', validation: 'MISMATCH', packingStatus: 'BLOCKED', releaseEligible: false,
    correctiveAction: 'Return the 64 GB unit to bin A-03-12. Pick and scan SKU SSD-NVME-128-BLK from bin A-03-14.',
  },
  {
    id: 'ORD-80422', customer: 'Jordan Lee', placedAt: '2026-12-17T09:21:00.000Z', priority: 'Standard', status: 'PICKING', station: 'ST-04',
    item: { sku: 'MUG-CER-350-WHT', name: 'Form ceramic travel mug', variant: '350 ml · Chalk white', variantKey: '350ML-CHALK-WHITE', bin: 'C-11-02', imageLabel: 'MUG' },
    pickedSku: null, scannedSku: null, scannedAt: null, validation: 'AWAITING_SCAN', packingStatus: 'AWAITING_SCAN', releaseEligible: false,
    correctiveAction: 'Scan the barcode on the picked item to validate this order line.',
  },
  {
    id: 'ORD-80423', customer: 'Avery Chen', placedAt: '2026-12-17T09:23:00.000Z', priority: 'Standard', status: 'PICKING', station: 'ST-04',
    item: { sku: 'KB-MECH-87-GRY', name: 'Keywell mechanical keyboard', variant: '87-key · Graphite · US layout', variantKey: '87KEY-GRAPHITE-US', bin: 'B-07-08', imageLabel: 'KEYS' },
    pickedSku: null, scannedSku: null, scannedAt: null, validation: 'AWAITING_SCAN', packingStatus: 'AWAITING_SCAN', releaseEligible: false,
    correctiveAction: 'Scan the barcode on the picked item to validate this order line.',
  },
  {
    id: 'ORD-80424', customer: 'Taylor Brooks', placedAt: '2026-12-17T09:26:00.000Z', priority: 'Standard', status: 'PICKING', station: 'ST-04',
    item: { sku: 'PHONE-NOVA-128-BLU', name: 'NovaPhone One smartphone', variant: '128 GB · Ocean blue', variantKey: '128GB-OCEAN-BLUE', bin: 'D-02-05', imageLabel: 'PHONE' },
    pickedSku: null, scannedSku: null, scannedAt: null, validation: 'AWAITING_SCAN', packingStatus: 'AWAITING_SCAN', releaseEligible: false,
    correctiveAction: 'Scan the barcode on the picked item to validate this order line.',
  },
];

const inventory = [
  { id: 'SSD-NVME-128-BLK', sku: 'SSD-NVME-128-BLK', name: 'NovaDrive Portable SSD', variant: '128 GB · Midnight black', variantKey: '128GB-MIDNIGHT-BLACK', bin: 'A-03-14', onHand: 18 },
  { id: 'SSD-NVME-64-BLK', sku: 'SSD-NVME-64-BLK', name: 'NovaDrive Portable SSD', variant: '64 GB · Midnight black', variantKey: '64GB-MIDNIGHT-BLACK', bin: 'A-03-12', onHand: 24 },
  { id: 'MUG-CER-350-WHT', sku: 'MUG-CER-350-WHT', name: 'Form ceramic travel mug', variant: '350 ml · Chalk white', variantKey: '350ML-CHALK-WHITE', bin: 'C-11-02', onHand: 31 },
  { id: 'MUG-CER-500-WHT', sku: 'MUG-CER-500-WHT', name: 'Form ceramic travel mug', variant: '500 ml · Chalk white', variantKey: '500ML-CHALK-WHITE', bin: 'C-11-03', onHand: 14 },
  { id: 'KB-MECH-87-GRY', sku: 'KB-MECH-87-GRY', name: 'Keywell mechanical keyboard', variant: '87-key · Graphite · US layout', variantKey: '87KEY-GRAPHITE-US', bin: 'B-07-08', onHand: 9 },
  { id: 'KB-MECH-104-GRY', sku: 'KB-MECH-104-GRY', name: 'Keywell mechanical keyboard', variant: '104-key · Graphite · US layout', variantKey: '104KEY-GRAPHITE-US', bin: 'B-07-09', onHand: 12 },
  { id: 'PHONE-NOVA-128-BLU', sku: 'PHONE-NOVA-128-BLU', name: 'NovaPhone One smartphone', variant: '128 GB · Ocean blue', variantKey: '128GB-OCEAN-BLUE', bin: 'D-02-05', onHand: 11 },
  { id: 'PHONE-NOVA-64-BLU', sku: 'PHONE-NOVA-64-BLU', name: 'NovaPhone One smartphone', variant: '64 GB · Ocean blue', variantKey: '64GB-OCEAN-BLUE', bin: 'D-02-04', onHand: 7 },
];

const station = { id: 'ST-04', name: 'North aisle · Station 04', shift: 'Day shift' };

module.exports = { seedOrders, inventory, station };