import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Fab,
  IconButton, InputAdornment, LinearProgress, Paper, Snackbar, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import {
  AccessTimeRounded, ArrowForwardRounded, CheckCircleRounded, CheckRounded, ChatRounded,
  ChevronRightRounded, CircleRounded, CloseRounded, Inventory2Rounded, LocalShippingRounded,
  LockRounded, LogoutRounded, MoreHorizRounded, NotificationsNoneRounded, QrCodeScannerRounded,
  RefreshRounded, ReportProblemRounded, SendRounded, ShieldRounded, SpaceDashboardRounded,
  SupportAgentRounded, TuneRounded, WarehouseRounded, WarningAmberRounded,
} from '@mui/icons-material';

const api = async (path, options = {}) => {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Request failed.');
  return body;
};

function formatTime(dateString) {
  if (!dateString) return '—';
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(dateString));
}

function getSupportSuggestions(order) {
  if (order.status === 'RELEASED') return ['What is this order’s status?', 'Why was this order released?', 'Can I scan it again?'];
  if (order.packingStatus === 'BLOCKED') return ['Why is packing blocked?', 'What should I do next?', 'Which SKU should I scan?'];
  if (order.releaseEligible) return ['Did this scan pass?', 'What should I do next?', 'Why does the exact SKU matter?'];
  return ['What should I scan?', 'Where is the pick bin?', 'What happens if the SKU is wrong?'];
}

function getSupportAnswer(question, order, scannedItem) {
  const prompt = question.toLowerCase();
  const requiredSku = order.item.sku;
  const requiredItem = `${order.item.name}, ${order.item.variant} (SKU ${requiredSku})`;
  const scannedDescription = order.scannedSku
    ? `${order.scannedSku}${scannedItem ? ` — ${scannedItem.variant}, bin ${scannedItem.bin}` : ' — not found in station inventory'}`
    : 'No item has been scanned yet';

  if (order.status === 'RELEASED') {
    return `${order.id} is already released from station ${order.station}. Its final validated item was ${requiredItem}. Do not scan or change a released order; follow your supervisor’s process if it needs correction.`;
  }
  if (prompt.includes('where') || prompt.includes('bin') || prompt.includes('location')) {
    return `Pick ${requiredItem} from bin ${order.item.bin}. ${scannedItem ? `The scanned item is listed at ${scannedItem.bin}.` : 'The order line’s bin is shown in Order details.'}`;
  }
  if (prompt.includes('why') || prompt.includes('block') || prompt.includes('pass') || prompt.includes('status')) {
    if (order.validation === 'MATCH' && order.releaseEligible) {
      return `This pick passed: scanned SKU ${order.scannedSku} and its inventory variant match the order. ${order.id} is eligible for release; select Validate & release when packing checks are complete.`;
    }
    if (order.validation === 'MISMATCH') {
      return `Packing is blocked because the order requires ${requiredItem}, but the scan was ${scannedDescription}. Product names do not override the exact SKU and variant checks.`;
    }
    if (order.validation === 'UNKNOWN_SKU') {
      return `Packing is blocked because ${order.scannedSku} is not in this station’s inventory. The order requires ${requiredItem}. Verify the label, return the item, and scan the required SKU.`;
    }
    return `No item has passed validation for ${order.id} yet. The required item is ${requiredItem}; scan its barcode before packing or release.`;
  }
  if (prompt.includes('wrong')) {
    return `A wrong or unknown SKU blocks packing and release. Pick ${requiredItem} from bin ${order.item.bin}, scan it, and follow the corrective action shown if the scan does not match.`;
  }
  if (prompt.includes('next') || prompt.includes('do') || prompt.includes('correct')) {
    if (order.validation === 'MATCH' && order.releaseEligible) return `The SKU and variant passed. Complete your normal packing checks, then select Validate & release for ${order.id}.`;
    if (order.packingStatus === 'BLOCKED') return order.correctiveAction;
    return `Pick ${requiredItem} from bin ${order.item.bin}, scan its barcode in the Pick validation field, then review the result before packing.`;
  }
  if (prompt.includes('sku') || prompt.includes('scan') || prompt.includes('item') || prompt.includes('expected')) {
    return `For ${order.id}, scan exactly ${requiredSku} for ${order.item.variant}, picked from bin ${order.item.bin}. The name is informational; the SKU and variant must match.`;
  }
  return `${order.id} requires ${requiredItem} from bin ${order.item.bin}. Current scan: ${scannedDescription}. ${order.releaseEligible ? 'It is eligible for release after packing checks.' : order.packingStatus === 'BLOCKED' ? order.correctiveAction : 'Scan the picked item to validate it before packing.'}`;
}

export default function App() {
  const [data, setData] = useState(null);
  const [selectedId, setSelectedId] = useState('ORD-80421');
  const [scanValue, setScanValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportInput, setSupportInput] = useState('');
  const [supportMessages, setSupportMessages] = useState([]);
  const scanRef = useRef(null);
  const selectedOrder = data?.orders.find((order) => order.id === selectedId) || data?.orders[0];
  const scannedItem = useMemo(() => data?.inventory.find((item) => item.sku === selectedOrder?.scannedSku), [data, selectedOrder]);

  useEffect(() => {
    if (selectedOrder) setSupportMessages([{ role: 'assistant', text: `I can help with ${selectedOrder.id}. Answers use this order’s current SKU, variant, bin, and scan result.` }]);
  }, [selectedId, selectedOrder?.id]);

  const refresh = async (keepSelected = true) => {
    const result = await api('/station/overview');
    setData(result);
    if (!keepSelected || !result.orders.some((order) => order.id === selectedId)) setSelectedId(result.selectedOrderId);
  };

  useEffect(() => { refresh(false).catch((error) => setToast(error.message)); }, []);

  const runScan = async (sku = scanValue) => {
    if (!selectedOrder || !sku.trim()) { scanRef.current?.focus(); return; }
    setBusy(true);
    try {
      const { order } = await api(`/orders/${selectedOrder.id}/scan`, { method: 'POST', body: JSON.stringify({ sku }) });
      setData((current) => ({ ...current, orders: current.orders.map((item) => item.id === order.id ? order : item) }));
      setScanValue('');
      setToast(order.releaseEligible ? 'Exact SKU and variant verified.' : 'Mismatch detected — packing is blocked.');
      scanRef.current?.focus();
    } catch (error) { setToast(error.message); }
    finally { setBusy(false); }
  };

  const releaseOrder = async () => {
    if (!selectedOrder) return;
    setBusy(true);
    try {
      const { order } = await api(`/orders/${selectedOrder.id}/release`, { method: 'POST', body: '{}' });
      setData((current) => ({ ...current, orders: current.orders.map((item) => item.id === order.id ? order : item) }));
      await refresh();
      setToast(`${order.id} released from station ST-04.`);
    } catch (error) { setToast(error.message); }
    finally { setBusy(false); }
  };

  const resetDemo = async () => {
    setBusy(true);
    try {
      await api('/demo/reset', { method: 'POST', body: '{}' });
      await refresh(false);
      setScanValue('');
      setSupportMessages([{ role: 'assistant', text: 'Demo data reset. I can help explain the current order and its validation result.' }]);
      setToast('Demo data restored to the original mismatch scenario.');
    } catch (error) { setToast(error.message); }
    finally { setBusy(false); }
  };

  const askSupport = (question = supportInput) => {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) return;
    setSupportMessages((messages) => [
      ...messages,
      { role: 'user', text: trimmedQuestion },
      { role: 'assistant', text: getSupportAnswer(trimmedQuestion, selectedOrder, scannedItem) },
    ]);
    setSupportInput('');
  };

  if (!data || !selectedOrder) return <Box className="loading-screen"><CircularProgress size={28} /><Typography color="text.secondary">Starting pick station…</Typography></Box>;

  const isMatch = selectedOrder.validation === 'MATCH';
  const isBlocked = selectedOrder.packingStatus === 'BLOCKED';
  const released = selectedOrder.status === 'RELEASED';
  const currentScannedSku = selectedOrder.scannedSku;

  return (
    <Box className="app-shell">
      <Box component="aside" className="sidebar">
        <Box className="brand"><Box className="brand-mark"><ShieldRounded /></Box><Box><Typography className="brand-name">PickGuard</Typography><Typography className="brand-caption">FULFILLMENT CONTROL</Typography></Box></Box>
        <Box className="site-select"><Box className="site-icon"><WarehouseRounded /></Box><Box sx={{ minWidth: 0, flex: 1 }}><Typography className="site-label">WAREHOUSE</Typography><Typography className="site-name">North Hub</Typography></Box><MoreHorizRounded className="muted-icon" /></Box>
        <Typography className="nav-label">WORKSPACE</Typography>
        <Box className="nav-item"><SpaceDashboardRounded /><span>Overview</span></Box>
        <Box className="nav-item active"><QrCodeScannerRounded /><span>Pick validation</span><Box className="nav-pip" /></Box>
        <Box className="nav-item"><Inventory2Rounded /><span>Inventory</span></Box>
        <Box className="nav-item"><LocalShippingRounded /><span>Dispatch</span></Box>
        <Typography className="nav-label tools-label">TOOLS</Typography>
        <Box className="nav-item"><TuneRounded /><span>Station settings</span></Box>
        <Box className="sidebar-bottom">
          <Card className="station-card"><CardContent><Box className="station-card-head"><Box className="online-dot" /><Typography>Station online</Typography></Box><Typography className="station-card-name">ST-04 · Pick & pack</Typography><Typography className="station-card-sub">Scanner input ready</Typography><Button size="small" onClick={resetDemo} startIcon={<RefreshRounded />} disabled={busy}>Reset demo</Button></CardContent></Card>
          <Box className="user-profile"><Avatar className="user-avatar">RL</Avatar><Box sx={{ flex: 1 }}><Typography className="user-name">Riley Morgan</Typography><Typography className="user-role">Fulfillment supervisor</Typography></Box><LogoutRounded className="muted-icon" /></Box>
        </Box>
      </Box>

      <Box component="main" className="main-area">
        <Box component="header" className="topbar"><Box className="breadcrumbs"><span>Warehouse</span><ChevronRightRounded /><strong>Pick validation</strong></Box><Stack direction="row" alignItems="center" spacing={1.5}><Chip size="small" icon={<CircleRounded />} label="Shift active" className="shift-chip" /><Tooltip title="Notifications"><IconButton size="small" className="top-icon"><NotificationsNoneRounded /></IconButton></Tooltip><Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} /><Avatar className="header-avatar">RL</Avatar></Stack></Box>
        <Box className="page-content">
          <Box className="page-heading"><Box><Box className="eyebrow"><Box className="live-dot" /> LIVE STATION · {data.station.id}</Box><Typography variant="h4" className="page-title">Pick validation</Typography><Typography className="page-subtitle">Verify every item by exact SKU and variant before it reaches the packing bench.</Typography></Box><Button variant="outlined" startIcon={<RefreshRounded />} onClick={() => refresh()} disabled={busy} className="refresh-button">Refresh</Button></Box>

          <Box className="metric-grid">
            <Card className="metric-card"><CardContent><Box className="metric-top"><span>ACTIVE ORDERS</span><Box className="metric-icon indigo"><Inventory2Rounded /></Box></Box><Typography className="metric-value">{data.counts.active.toString().padStart(2, '0')}</Typography><Typography className="metric-note">Assigned to this station</Typography></CardContent></Card>
            <Card className="metric-card"><CardContent><Box className="metric-top"><span>BLOCKED PICKS</span><Box className="metric-icon coral"><LockRounded /></Box></Box><Typography className="metric-value">{data.counts.blocked.toString().padStart(2, '0')}</Typography><Typography className="metric-note"><span className={data.counts.blocked ? 'text-danger' : 'text-success'}>{data.counts.blocked ? 'Needs correction' : 'No blockers'}</span> at this station</Typography></CardContent></Card>
            <Card className="metric-card"><CardContent><Box className="metric-top"><span>READY TO RELEASE</span><Box className="metric-icon mint"><CheckCircleRounded /></Box></Box><Typography className="metric-value">{data.counts.ready.toString().padStart(2, '0')}</Typography><Typography className="metric-note">Exact match verified</Typography></CardContent></Card>
            <Card className="metric-card"><CardContent><Box className="metric-top"><span>SHIFT PROGRESS</span><Box className="metric-icon amber"><AccessTimeRounded /></Box></Box><Typography className="metric-value">{data.counts.released}<span className="metric-total"> / {data.orders.length}</span></Typography><LinearProgress variant="determinate" value={(data.counts.released / data.orders.length) * 100} className="progress-line" /><Typography className="metric-note">Orders released this shift</Typography></CardContent></Card>
          </Box>

          <Box className="work-layout">
            <Box className="work-column">
              <Card className="order-card"><CardContent>
                <Box className="section-heading"><Box><Box className="section-kicker">CURRENT PICK</Box><Typography variant="h6">Order details</Typography></Box><Chip size="small" label={selectedOrder.priority} className={selectedOrder.priority === 'Express' ? 'priority-chip express' : 'priority-chip'} /></Box>
                <Box className="order-meta"><Box><Typography className="field-label">ORDER NUMBER</Typography><Typography className="order-number">{selectedOrder.id}</Typography></Box><Box><Typography className="field-label">CUSTOMER</Typography><Typography className="meta-value">{selectedOrder.customer}</Typography></Box><Box><Typography className="field-label">PLACED</Typography><Typography className="meta-value">{formatTime(selectedOrder.placedAt)}</Typography></Box></Box>
                <Divider className="soft-divider" />
                <Box className="product-section"><Box className="product-thumb"><Inventory2Rounded /><span>{selectedOrder.item.imageLabel}</span></Box><Box className="product-copy"><Typography className="field-label">CUSTOMER ORDER · QTY 1</Typography><Typography className="product-name">{selectedOrder.item.name}</Typography><Typography className="product-variant">{selectedOrder.item.variant}</Typography></Box><Box className="bin-tag"><Typography>BIN LOCATION</Typography><strong>{selectedOrder.item.bin}</strong></Box></Box>
                <Box className="sku-required"><Box><Typography className="field-label">REQUIRED SKU</Typography><Typography className="mono required-sku">{selectedOrder.item.sku}</Typography></Box><Box className="variant-check"><CheckRounded /><span>Variant locked</span></Box></Box>
                <Box className="scan-area"><Box className="scan-label-row"><Box><Typography className="scan-title">Scan picked item</Typography><Typography className="scan-helper">Use a barcode scanner or enter the SKU below.</Typography></Box><Box className="scanner-ready"><span /> SCANNER READY</Box></Box>
                  <Box className="scan-control"><TextField inputRef={scanRef} fullWidth value={scanValue} onChange={(event) => setScanValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); runScan(); } }} placeholder="Click here, then scan or type a SKU" disabled={busy || released} InputProps={{ startAdornment: <InputAdornment position="start"><QrCodeScannerRounded className="input-scan-icon" /></InputAdornment> }} inputProps={{ 'aria-label': 'Scanned item SKU' }} /><Button variant="contained" onClick={() => runScan()} disabled={busy || released || !scanValue.trim()} endIcon={busy ? <CircularProgress size={16} color="inherit" /> : <ArrowForwardRounded />} className="scan-button">Validate pick</Button></Box>
                  <Box className="scan-suggestions"><span>DEMO SCANS</span><Button onClick={() => runScan('SSD-NVME-64-BLK')} disabled={busy || released}>SSD-NVME-64-BLK <WarningAmberRounded /></Button><Button onClick={() => runScan(selectedOrder.item.sku)} disabled={busy || released}>Scan correct SKU</Button></Box>
                </Box>
              </CardContent></Card>

              <Card className="validation-card"><CardContent><Box className="section-heading validation-heading"><Box><Box className="section-kicker">PICK GATE</Box><Typography variant="h6">Validation results</Typography></Box><Typography className="last-scan">Last scan <strong>{formatTime(selectedOrder.scannedAt)}</strong></Typography></Box>
                <Box className={`result-banner ${isMatch ? 'pass' : isBlocked ? 'fail' : released ? 'pass' : 'waiting'}`}><Box className="result-icon">{isMatch || released ? <CheckCircleRounded /> : isBlocked ? <ReportProblemRounded /> : <QrCodeScannerRounded />}</Box><Box className="result-copy"><Typography className="result-title">{released ? 'Order released' : isMatch ? 'Exact match verified' : isBlocked ? 'SKU / variant mismatch detected' : 'Awaiting item scan'}</Typography><Typography className="result-detail">{released ? 'This order passed station validation and is released.' : isMatch ? 'Scanned SKU and variant match the customer order.' : isBlocked ? 'Pack gate locked. This item cannot be packed or released.' : 'Scan the picked item to run the exact SKU check.'}</Typography></Box><Chip className={`status-chip ${isMatch || released ? 'ok' : isBlocked ? 'blocked' : 'pending'}`} label={released ? 'RELEASED' : isMatch ? 'PASS' : isBlocked ? 'BLOCKED' : 'PENDING'} /></Box>
                <Box className="compare-table"><Box className="compare-head"><Typography>VALIDATION</Typography><Typography>ORDER REQUIRES</Typography><Typography>PICKED / SCANNED</Typography><Typography>RESULT</Typography></Box>
                  <Box className="compare-row"><Box className="compare-label"><span className="compare-symbol sku-symbol">#</span><Typography>Exact SKU</Typography></Box><Typography className="mono compare-value">{selectedOrder.item.sku}</Typography><Typography className={`mono compare-value ${currentScannedSku && currentScannedSku !== selectedOrder.item.sku ? 'wrong-value' : ''}`}>{currentScannedSku || 'Not scanned'}</Typography><Box>{isMatch || released ? <Chip size="small" icon={<CheckRounded />} label="Match" className="result-chip match" /> : isBlocked ? <Chip size="small" icon={<WarningAmberRounded />} label="Mismatch" className="result-chip mismatch" /> : <Chip size="small" label="Pending" className="result-chip pending-chip" />}</Box></Box>
                  <Box className="compare-row"><Box className="compare-label"><span className="compare-symbol variant-symbol"><CheckRounded /></span><Typography>Variant</Typography></Box><Typography className="compare-value">{selectedOrder.item.variant}</Typography><Typography className={`compare-value ${scannedItem && scannedItem.variantKey !== selectedOrder.item.variantKey ? 'wrong-value' : ''}`}>{scannedItem?.variant || (currentScannedSku ? 'Unknown SKU' : 'Not scanned')}</Typography><Box>{isMatch || released ? <Chip size="small" icon={<CheckRounded />} label="Match" className="result-chip match" /> : isBlocked ? <Chip size="small" icon={<WarningAmberRounded />} label="Mismatch" className="result-chip mismatch" /> : <Chip size="small" label="Pending" className="result-chip pending-chip" />}</Box></Box>
                  <Box className="compare-row"><Box className="compare-label"><span className="compare-symbol bin-symbol"><WarehouseRounded /></span><Typography>Pick bin</Typography></Box><Typography className="compare-value mono">{selectedOrder.item.bin}</Typography><Typography className={`compare-value mono ${scannedItem && scannedItem.bin !== selectedOrder.item.bin ? 'wrong-value' : ''}`}>{scannedItem?.bin || '—'}</Typography><Box><Chip size="small" label={scannedItem ? (scannedItem.bin === selectedOrder.item.bin ? 'Correct bin' : 'Wrong bin') : '—'} className={`result-chip ${scannedItem?.bin === selectedOrder.item.bin ? 'match' : 'pending-chip'}`} /></Box></Box>
                </Box>
                <Box className={`action-box ${isBlocked ? 'action-error' : isMatch ? 'action-success' : ''}`}><Box className="action-leading">{isBlocked ? <WarningAmberRounded /> : isMatch ? <CheckCircleRounded /> : <TuneRounded />}</Box><Box sx={{ flex: 1 }}><Typography className="action-title">{isBlocked ? 'Corrective action required' : isMatch ? 'No corrective action required' : 'Next step'}</Typography><Typography className="action-description">{selectedOrder.correctiveAction}</Typography></Box></Box>
                <Box className="release-row"><Box className="release-info"><Box className={`release-lock ${selectedOrder.releaseEligible ? 'unlocked' : ''}`}>{selectedOrder.releaseEligible || released ? <CheckRounded /> : <LockRounded />}</Box><Box><Typography className="release-title">Order release eligibility</Typography><Typography className="release-subtitle">{released ? 'Released from station' : selectedOrder.releaseEligible ? 'Eligible · exact SKU + variant passed' : 'Ineligible · resolve validation before packing'}</Typography></Box></Box><Button variant="contained" onClick={releaseOrder} disabled={!selectedOrder.releaseEligible || released || busy} startIcon={released ? <CheckRounded /> : <LockRounded />} className="release-button">{released ? 'Released' : 'Validate & release'}</Button></Box>
              </CardContent></Card>
            </Box>

            <Box className="side-column">
              <Card className="queue-card"><CardContent><Box className="queue-heading"><Box><Box className="section-kicker">STATION QUEUE</Box><Typography variant="h6">Up next</Typography></Box><Chip size="small" label={`${data.orders.length} orders`} className="queue-count" /></Box><Box className="queue-list">{data.orders.map((order, index) => {
                const active = selectedId === order.id;
                const blocked = order.packingStatus === 'BLOCKED';
                const done = order.status === 'RELEASED';
                return <Button key={order.id} className={`queue-item ${active ? 'selected' : ''}`} onClick={() => { setSelectedId(order.id); setScanValue(''); }}><Box className={`queue-index ${blocked ? 'queue-index-blocked' : done ? 'queue-index-done' : ''}`}>{blocked ? <WarningAmberRounded /> : done ? <CheckRounded /> : String(index + 1).padStart(2, '0')}</Box><Box className="queue-copy"><Typography className="queue-order-id">{order.id}</Typography><Typography className="queue-product">{order.item.name}</Typography><Typography className="queue-variant">{order.item.variant}</Typography></Box><Box className="queue-state"><span className={`queue-state-dot ${blocked ? 'danger' : done || order.releaseEligible ? 'good' : ''}`} /><Typography>{blocked ? 'Blocked' : done ? 'Released' : order.releaseEligible ? 'Ready' : 'Awaiting'}</Typography>{active && <ChevronRightRounded className="queue-arrow" />}</Box></Button>;
              })}</Box><Divider className="soft-divider" /><Box className="queue-footer"><Box className="queue-live-dot" /><span>Queue synced just now</span><Button onClick={() => refresh()} aria-label="Refresh order queue"><RefreshRounded /></Button></Box></CardContent></Card>
              <Card className="integrity-card"><CardContent><Box className="integrity-icon"><ShieldRounded /></Box><Box><Typography className="integrity-title">Exact match policy</Typography><Typography className="integrity-copy">Product names are informational only. Release requires the expected SKU and variant key to match.</Typography></Box></CardContent></Card>
              <Box className="station-footer"><WarehouseRounded /><span>{data.station.name}</span><span className="footer-separator">·</span><span>{data.station.shift}</span></Box>
            </Box>
          </Box>
          <Box className="page-footer"><span>PickGuard demo · Synthetic warehouse records only</span><span>Validation events are simulated for demonstration</span></Box>
        </Box>
      </Box>
      <Snackbar open={Boolean(toast)} autoHideDuration={3600} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}><Alert onClose={() => setToast('')} severity={toast.toLowerCase().includes('mismatch') || toast.toLowerCase().includes('blocked') ? 'warning' : 'success'} variant="filled" sx={{ width: '100%' }}>{toast}</Alert></Snackbar>
      <Box>
        {supportOpen && <Paper elevation={10} role="dialog" aria-label="PickGuard support" sx={{ position: 'fixed', zIndex: 1300, right: { xs: 12, sm: 24 }, bottom: { xs: 82, sm: 92 }, width: { xs: 'calc(100vw - 24px)', sm: 370 }, height: { xs: 'min(76vh, 570px)', sm: 560 }, display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid #e6eaf1', borderRadius: 3 }}>
          <Box sx={{ px: 2, py: 1.6, display: 'flex', alignItems: 'center', gap: 1.2, bgcolor: '#4658d8', color: '#fff' }}>
            <Avatar sx={{ width: 34, height: 34, bgcolor: '#ffffff25', color: '#fff' }}><SupportAgentRounded fontSize="small" /></Avatar>
            <Box sx={{ flex: 1 }}><Typography sx={{ fontSize: 13, fontWeight: 700 }}>PickGuard support</Typography><Typography sx={{ fontSize: 10, opacity: 0.8 }}>Order-aware pick guidance</Typography></Box>
            <IconButton size="small" aria-label="Close support" onClick={() => setSupportOpen(false)} sx={{ color: '#fff' }}><CloseRounded fontSize="small" /></IconButton>
          </Box>
          <Box sx={{ px: 1.5, py: 1, bgcolor: '#f8f9fc', borderBottom: '1px solid #edf0f5' }}><Typography sx={{ fontSize: 10, color: '#66738a' }}>Current order <strong>{selectedOrder.id}</strong> · {selectedOrder.packingStatus === 'BLOCKED' ? 'Blocked' : selectedOrder.status === 'RELEASED' ? 'Released' : selectedOrder.releaseEligible ? 'Ready' : 'Awaiting scan'}</Typography></Box>
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {supportMessages.map((message, index) => <Box key={`${index}-${message.role}`} sx={{ display: 'flex', justifyContent: message.role === 'user' ? 'flex-end' : 'flex-start' }}><Box sx={{ maxWidth: '90%', px: 1.2, py: 1, borderRadius: message.role === 'user' ? '12px 12px 3px 12px' : '12px 12px 12px 3px', bgcolor: message.role === 'user' ? '#4658d8' : '#f1f3f8', color: message.role === 'user' ? '#fff' : '#445168' }}><Typography sx={{ fontSize: 11, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{message.text}</Typography></Box></Box>)}
            <Box sx={{ pt: 0.5 }}><Typography sx={{ mb: 0.8, fontSize: 9, color: '#919bad', fontWeight: 700, letterSpacing: 0.5 }}>SUGGESTED QUESTIONS</Typography><Stack spacing={0.7}>{getSupportSuggestions(selectedOrder).map((question) => <Button key={question} size="small" variant="outlined" onClick={() => askSupport(question)} sx={{ justifyContent: 'flex-start', borderColor: '#e5e9f1', color: '#536078', bgcolor: '#fff', fontSize: 10, textAlign: 'left', py: 0.65 }}>{question}</Button>)}</Stack></Box>
          </Box>
          <Box sx={{ p: 1.2, display: 'flex', gap: 0.8, borderTop: '1px solid #edf0f5' }}><TextField fullWidth size="small" value={supportInput} onChange={(event) => setSupportInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); askSupport(); } }} placeholder="Ask about this pick…" inputProps={{ 'aria-label': 'Ask PickGuard support' }} sx={{ '& .MuiOutlinedInput-root': { fontSize: 11, borderRadius: 2 } }} /><IconButton color="primary" aria-label="Send question" onClick={() => askSupport()} disabled={!supportInput.trim()}><SendRounded fontSize="small" /></IconButton></Box>
          <Typography sx={{ px: 1.5, pb: 1, fontSize: 8, color: '#9aa3b1' }}>Basic demo assistant · Answers use synthetic order data; no external AI or customer data.</Typography>
        </Paper>}
        <Fab color="primary" aria-label={supportOpen ? 'Close support' : 'Open PickGuard support'} onClick={() => setSupportOpen((open) => !open)} sx={{ position: 'fixed', zIndex: 1301, right: { xs: 14, sm: 28 }, bottom: { xs: 14, sm: 24 }, width: 54, height: 54, boxShadow: '0 6px 20px rgba(70,88,216,.3)' }}>{supportOpen ? <CloseRounded /> : <ChatRounded />}</Fab>
      </Box>
    </Box>
  );
}