import React, { useEffect, useRef, useState } from "react";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { checkInFields, displayDate, useHealthResource, vitalFields } from "./health.js";

const metrics = [...checkInFields, ...vitalFields];

function TrendPlot({ data, metric }) {
  const container = useRef(null);

  useEffect(() => {
    const host = container.current;
    const start = Date.parse(data.from);
    const length = Math.round((Date.parse(data.to) - start) / 86400000) + 1;
    const days = Array.from({ length }, (_, index) => index);
    const readings = Array(length).fill(null);
    for (const point of data.points) {
      readings[Math.round((Date.parse(point.date) - start) / 86400000)] = point.value;
    }

    const format = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
    const chart = new uPlot({
      width: Math.max(1, host.clientWidth),
      height: 230,
      scales: { x: { time: false } },
      axes: [
        {
          stroke: "#5f6d82",
          space: 65,
          values: (_plot, ticks) => ticks.map((tick) => format.format(start + tick * 86400000)),
        },
        { stroke: "#5f6d82", size: 56 },
      ],
      series: [
        { label: "Date" },
        {
          label: metric.unit,
          stroke: "#1677e8",
          width: 2,
          points: { show: true, size: 6 },
          spanGaps: false,
        },
      ],
      legend: { show: false },
    }, [days, readings], host);

    const observer = new ResizeObserver(() => {
      if (host.clientWidth > 0) chart.setSize({ width: host.clientWidth, height: 230 });
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      chart.destroy();
    };
  }, [data, metric]);

  return (
    <>
      <div className="health-chart" ref={container} aria-hidden="true" />
      <details className="health-chart-data">
        <summary>View chart data</summary>
        <ul>
          {data.points.map(({ date, value }) => (
            <li key={date}>{displayDate(date)} · {value} {metric.unit}</li>
          ))}
        </ul>
      </details>
    </>
  );
}

export default function HealthTrend({ today, revision, onRetry }) {
  const [selection, setSelection] = useState("steps");
  const [days, setDays] = useState("7");
  const metric = metrics.find(({ name }) => name === selection);
  const result = useHealthResource(`/trends?date=${today}&metric=${selection}&days=${days}`, revision);

  return (
    <section className="health-panel" aria-labelledby="health-trends">
      <div className="health-panel-heading">
        <div>
          <h2 id="health-trends">Trends</h2>
          <p className="health-muted">Last recorded value each day</p>
        </div>
        <div className="health-actions">
          <div className="health-field">
            <label htmlFor="health-trend-metric">Metric</label>
            <select id="health-trend-metric" value={selection} onChange={(event) => setSelection(event.target.value)}>
              {metrics.map(({ name, label, unit }) => <option key={name} value={name}>{label} ({unit})</option>)}
            </select>
          </div>
          <div className="health-field">
            <label htmlFor="health-trend-period">Period</label>
            <select id="health-trend-period" value={days} onChange={(event) => setDays(event.target.value)}>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
            </select>
          </div>
        </div>
      </div>
      {result.loading && <p role="status">Loading trend…</p>}
      {result.error && (
        <div role="alert" className="health-error">
          {result.error} <button className="health-secondary" onClick={onRetry}>Retry</button>
        </div>
      )}
      {result.data && (result.data.points.length ? (
        <TrendPlot data={result.data} metric={metric} />
      ) : <p className="health-empty">No {metric.label.toLowerCase()} entries in this period.</p>)}
    </section>
  );
}
