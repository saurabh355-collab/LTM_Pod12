require('dotenv').config();
const path = require('path');
const jsonServer = require('json-server');
const { seedOrders, inventory, station } = require('./data');

const server = jsonServer.create();
const router = jsonServer.router(path.join(__dirname, 'db.json'));
const db = router.db;
const PORT = Number(process.env.PORT) || 4000;

server.use(jsonServer.defaults({ logger: true }));
server.use(jsonServer.bodyParser);

server.get('/api/health', (_req, res) => res.json({ ok: true, station: station.id }));

server.get('/api/station/overview', (_req, res) => {
  const orders = db.get('orders').value();
  const selected = orders.find((order) => order.id === 'ORD-80421') || orders[0];
  const counts = {
    active: orders.filter((order) => order.status !== 'RELEASED').length,
    blocked: orders.filter((order) => order.packingStatus === 'BLOCKED').length,
    ready: orders.filter((order) => order.releaseEligible && order.status !== 'RELEASED').length,
    released: orders.filter((order) => order.status === 'RELEASED').length,
  };
  res.json({ orders, selectedOrderId: selected?.id, inventory: db.get('inventory').value(), counts, station: db.get('station').value() });
});

server.post('/api/orders/:id/scan', (req, res) => {
  const rawSku = typeof req.body?.sku === 'string' ? req.body.sku.trim() : '';
  if (!rawSku) return res.status(400).json({ error: 'Enter or scan a SKU before continuing.' });
  const order = db.get('orders').find({ id: req.params.id }).value();
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.status === 'RELEASED') return res.status(409).json({ error: 'This order is already released and cannot be changed.' });

  const normalizedSku = rawSku.toUpperCase();
  const scannedItem = db.get('inventory').find((item) => item.sku.toUpperCase() === normalizedSku).value();
  const exactSkuMatch = normalizedSku === order.item.sku.toUpperCase();
  const exactVariantMatch = Boolean(scannedItem && scannedItem.variantKey === order.item.variantKey);
  const updatedOrder = {
    ...order,
    pickedSku: normalizedSku,
    scannedSku: normalizedSku,
    scannedAt: new Date().toISOString(),
    validation: exactSkuMatch && exactVariantMatch ? 'MATCH' : (scannedItem ? 'MISMATCH' : 'UNKNOWN_SKU'),
    packingStatus: exactSkuMatch && exactVariantMatch ? 'READY' : 'BLOCKED',
    releaseEligible: exactSkuMatch && exactVariantMatch,
  };

  if (updatedOrder.releaseEligible) {
    updatedOrder.correctiveAction = 'No correction required. Exact SKU and variant verified; continue to packing validation.';
  } else if (!scannedItem) {
    updatedOrder.correctiveAction = `SKU ${normalizedSku} is not in this station’s synthetic inventory. Verify the label, return the item, and scan the correct SKU ${order.item.sku}.`;
  } else {
    updatedOrder.correctiveAction = `Return ${scannedItem.variant} (SKU ${scannedItem.sku}) to bin ${scannedItem.bin}. Pick ${order.item.variant} from bin ${order.item.bin} and scan SKU ${order.item.sku}.`;
  }

  db.get('orders').find({ id: order.id }).assign(updatedOrder).write();
  return res.json({ order: updatedOrder });
});

server.post('/api/orders/:id/release', (req, res) => {
  const order = db.get('orders').find({ id: req.params.id }).value();
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (!order.releaseEligible || order.validation !== 'MATCH' || order.scannedSku !== order.item.sku) {
    return res.status(409).json({ error: 'Release blocked. A passing exact SKU and variant scan is required.' });
  }
  const updatedOrder = {
    ...order,
    status: 'RELEASED',
    packingStatus: 'RELEASED',
    releasedAt: new Date().toISOString(),
    correctiveAction: 'None. Exact SKU and variant passed; order released from station ST-04.',
  };
  db.get('orders').find({ id: order.id }).assign(updatedOrder).write();
  return res.json({ order: updatedOrder });
});

server.post('/api/demo/reset', (_req, res) => {
  db.set('orders', structuredClone(seedOrders)).write();
  db.set('inventory', structuredClone(inventory)).write();
  db.set('station', station).write();
  return res.json({ ok: true, orders: db.get('orders').value() });
});

// JSON Server provides basic CRUD at /api/orders, /api/inventory, and /api/station.
server.use('/api', router);
server.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Unexpected server error. Please try again.' });
});

server.listen(PORT, () => console.log(`PickGuard JSON Server listening on http://localhost:${PORT}`));