export default function BusinessCharts({ enquiries, purchaseOrders }) {
  // Group by product variety for KGs Sold & Revenue
  const varieties = ['Dabu Variety', 'White / Pink (Gaji)'];

  const varietyStats = varieties.map((v) => {
    const matching = enquiries.filter((e) => e.peanutType === v);
    const kgs = matching.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const revenue = matching.reduce((sum, item) => sum + (Number(item.totalAmount) || 0), 0);
    return { variety: v, kgs, revenue };
  });



  // Group by delivery date (neededBy) for demand vs. stock flow
  const dateMap = new Map();
  enquiries.forEach((e) => {
    const d = e.neededBy || e.date;
    if (!dateMap.has(d)) {
      dateMap.set(d, { date: d, demandKg: 0, supplyKg: 0, salesAmount: 0 });
    }
    const entry = dateMap.get(d);
    entry.demandKg += Number(e.quantity) || 0;
    entry.salesAmount += Number(e.totalAmount) || 0;
  });

  
  purchaseOrders.forEach((po) => {
    const d = po.neededBy || po.date;
    if (!dateMap.has(d)) {
      dateMap.set(d, { date: d, demandKg: 0, supplyKg: 0, salesAmount: 0 });
    }
    const entry = dateMap.get(d);
    entry.supplyKg += Number(po.quantityKg) || 0;
  });

  const timelineData = Array.from(dateMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const totalSalesAmount = enquiries.reduce((sum, e) => sum + (Number(e.totalAmount) || 0), 0);
  const totalKgsSold = enquiries.reduce((sum, e) => sum + (Number(e.quantity) || 0), 0);
  const totalCollected = enquiries.reduce((sum, e) => sum + (Number(e.paidAmount) || 0), 0);
  const avgOrderValue = enquiries.length ? Math.round(totalSalesAmount / enquiries.length) : 0;

  const maxKgs = Math.max(
    100,
    ...varietyStats.map((x) => x.kgs),
    ...timelineData.map((x) => Math.max(x.demandKg, x.supplyKg))
  );
  const maxSales = Math.max(1000, ...timelineData.map((x) => x.salesAmount));

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <h1 className="flow-title">Business Performance Overview</h1>
        <p className="flow-subtitle" style={{ marginBottom: 0 }}>
          Common operational metrics across sales value, volume sold (kg), and delivery schedule demand.
        </p>
      </div>

      {/* Summary Metric Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Sales Value</span>
          <strong className="kpi-value">₹{totalSalesAmount.toLocaleString()}</strong>
          <span className="kpi-sub">Avg ₹{avgOrderValue.toLocaleString()} / enquiry</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total KGs Sold / Quoted</span>
          <strong className="kpi-value">{totalKgsSold.toLocaleString()} kg</strong>
          <span className="kpi-sub">{Math.ceil(totalKgsSold / 50)} × 50 kg bags</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Payments Collected</span>
          <strong className="kpi-value">₹{totalCollected.toLocaleString()}</strong>
          <span className="kpi-sub">
            ₹{Math.max(0, totalSalesAmount - totalCollected).toLocaleString()} receivable
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Active Enquiries / Orders</span>
          <strong className="kpi-value">{enquiries.length}</strong>
          <span className="kpi-sub">
            {enquiries.filter((e) => e.status === 'Order Confirmed').length} confirmed
          </span>
        </div>
      </div>

      <div className="two-col-grid">
        {/* Chart 1: KGs & Revenue by Variety (SVG Bar Chart) */}
        <div className="form-card">
          <h3 style={{ color: '#192a46', marginBottom: '4px' }}>KGs & Sales by Groundnut Variety</h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
            Comparison of volume (kg) and order value (₹) across varieties.
          </p>

          <svg viewBox="0 0 420 220" className="chart-svg" role="img" aria-label="KGs by variety chart">
            <line x1="45" y1="175" x2="400" y2="175" stroke="#d5cbb2" strokeWidth="1.5" />
            {varietyStats.map((stat, idx) => {
              const barHeight = Math.max(12, Math.round((stat.kgs / maxKgs) * 130));
              const xPos = 85 + idx * 170;
              const yPos = 175 - barHeight;
              const shortLabel = stat.variety === 'Dabu Variety' ? 'Dabu' : 'Gaji (White/Pink)';

              return (
                <g key={stat.variety}>
                  <text x={xPos + 36} y={yPos - 18} textAnchor="middle" fontSize="12" fontWeight="700" fill="#192a46">
                    {stat.kgs.toLocaleString()} kg
                  </text>
                  <text x={xPos + 36} y={yPos - 5} textAnchor="middle" fontSize="11" fill="#c2590a">
                    ₹{stat.revenue.toLocaleString()}
                  </text>
                  <rect
                    x={xPos}
                    y={yPos}
                    width="72"
                    height={barHeight}
                    rx="6"
                    fill={idx === 0 ? '#192a46' : '#f5b700'}
                  />
                  <text x={xPos + 36} y="196" textAnchor="middle" fontSize="12" fontWeight="600" fill="#4b5563">
                    {shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Chart 2: Sales Amount by Delivery Date (SVG Column Chart) */}
        <div className="form-card">
          <h3 style={{ color: '#192a46', marginBottom: '4px' }}>Sales Amount by Delivery Date</h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
            Order value grouped by customer required delivery date.
          </p>

          <svg viewBox="0 0 420 220" className="chart-svg" role="img" aria-label="Sales amount by delivery date">
            <line x1="36" y1="175" x2="405" y2="175" stroke="#d5cbb2" strokeWidth="1.5" />
            {timelineData.map((item, idx) => {
              const stepW = Math.min(84, Math.floor(330 / Math.max(1, timelineData.length)));
              const gap = 16;
              const xPos = 50 + idx * (stepW + gap);
              const barH = item.salesAmount > 0 ? Math.max(10, Math.round((item.salesAmount / maxSales) * 125)) : 2;
              const yPos = 175 - barH;

              return (
                <g key={item.date}>
                  {item.salesAmount > 0 && (
                    <text x={xPos + stepW / 2} y={yPos - 6} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#192a46">
                      ₹{Math.round(item.salesAmount / 1000)}k
                    </text>
                  )}
                  <rect
                    x={xPos}
                    y={yPos}
                    width={stepW}
                    height={barH}
                    rx="5"
                    fill="#c2590a"
                  />
                  <text x={xPos + stepW / 2} y="194" textAnchor="middle" fontSize="10.5" fill="#4b5563">
                    {item.date.slice(5)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Chart 3: Customer Demand (kg) vs Supplier PO Stock (kg) by Date */}
      <div className="form-card" style={{ marginTop: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <div>
            <h3 style={{ color: '#192a46' }}>Customer Demand vs. Supplier Stock by Date (kg)</h3>
            <p style={{ fontSize: '13px', color: '#64748b' }}>
              Tracks required customer delivery volume against scheduled supplier stock.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '16px', fontSize: '12px', fontWeight: '600' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <i style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#192a46', display: 'inline-block' }} />
              Customer Demand (kg)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <i style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#1b6b3a', display: 'inline-block' }} />
              Supplier PO Stock (kg)
            </span>
          </div>
        </div>

        <svg viewBox="0 0 820 210" className="chart-svg" role="img" aria-label="Demand vs stock comparison">
          <line x1="40" y1="168" x2="795" y2="168" stroke="#d5cbb2" strokeWidth="1.5" />
          {timelineData.map((row, idx) => {
            const groupWidth = Math.min(130, Math.floor(720 / Math.max(1, timelineData.length)));
            const baseX = 55 + idx * (groupWidth + 18);
            const barW = Math.max(16, Math.floor((groupWidth - 10) / 2));

            const demandH = row.demandKg > 0 ? Math.max(8, Math.round((row.demandKg / maxKgs) * 125)) : 0;
            const supplyH = row.supplyKg > 0 ? Math.max(8, Math.round((row.supplyKg / maxKgs) * 125)) : 0;

            return (
              <g key={row.date}>
                <rect
                  x={baseX}
                  y={168 - demandH}
                  width={barW}
                  height={demandH}
                  rx="4"
                  fill="#192a46"
                />
                <rect
                  x={baseX + barW + 6}
                  y={168 - supplyH}
                  width={barW}
                  height={supplyH}
                  rx="4"
                  fill="#1b6b3a"
                />
                <text x={baseX + barW + 3} y="188" textAnchor="middle" fontSize="11" fontWeight="600" fill="#4b5563">
                  {row.date}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}