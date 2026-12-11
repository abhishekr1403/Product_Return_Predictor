import { useEffect, useState } from 'react';
import { RISK_CONFIG } from '../constants';

function getRiskLevel(proba) {
  if (proba < 0.3) return 'Low';
  if (proba < 0.6) return 'Medium';
  return 'High';
}

function formatProbability(probability) {
  if (probability < 0.0001) return '<0.01%';
  if (probability > 0.9999) return '>99.99%';
  const percent = Math.floor(probability * 10_000) / 100;
  return `${percent.toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;
}

function ProbabilityMeter({ probability, riskLevel }) {
  const pct = probability * 100;
  const [displayed, setDisplayed] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDisplayed(pct), 80);
    return () => clearTimeout(t);
  }, [pct]);

  const zone = riskLevel.toLowerCase();

  return (
    <div className="prob-meter">
      <div className="prob-meter-header">
        <span className="prob-meter-label">Return Probability</span>
        <span className="prob-meter-value">{formatProbability(probability)}</span>
      </div>
      <div className="prob-track">
        <div
          className="prob-fill"
          style={{ width: `${displayed}%` }}
        />
      </div>
      {/* 3-zone legend bar */}
      <div className="risk-zones">
        <div className={`risk-zone zone-low${zone === 'low' ? ' active' : ''}`} style={{ flex: 30 }} />
        <div className={`risk-zone zone-medium${zone === 'medium' ? ' active' : ''}`} style={{ flex: 30 }} />
        <div className={`risk-zone zone-high${zone === 'high' ? ' active' : ''}`} style={{ flex: 40 }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
        <span style={{ fontSize: 10, color: 'var(--risk-low)', opacity: zone === 'low' ? 1 : 0.4 }}>Low (&lt;30%)</span>
        <span style={{ fontSize: 10, color: 'var(--risk-medium)', opacity: zone === 'medium' ? 1 : 0.4 }}>Medium (30–59%)</span>
        <span style={{ fontSize: 10, color: 'var(--risk-high)', opacity: zone === 'high' ? 1 : 0.4 }}>High (≥60%)</span>
      </div>
    </div>
  );
}

export default function ResultPanel({ result, onReset }) {
  const {
    return_probability,
    will_return,
    confidence,
    threshold_used,
    model_name,
  } = result;

  const riskLevel = getRiskLevel(return_probability);
  const cfg = RISK_CONFIG[riskLevel];
  const probabilityLabel = formatProbability(return_probability);

  return (
    <div className="result-panel">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div className="section-title" style={{ marginBottom: 0 }}>Prediction Result</div>
        <button
          id="btn-new-prediction"
          onClick={onReset}
          style={{
            background: 'rgba(99,102,241,0.1)',
            border: '1px solid rgba(99,102,241,0.25)',
            borderRadius: 8,
            color: 'var(--text-accent)',
            fontSize: 12,
            fontWeight: 600,
            padding: '7px 14px',
            cursor: 'pointer',
            fontFamily: 'Inter, sans-serif',
            transition: 'all 0.2s',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,102,241,0.2)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(99,102,241,0.1)'}
        >
          ↩ New Prediction
        </button>
      </div>

      {/* ── Main risk card ── */}
      <div className={`risk-card ${cfg.colorClass}`}>
        <div className="risk-card-glow" />

        <div className="risk-icon-wrap">
          <span style={{ fontSize: 38 }}>{cfg.icon}</span>
        </div>

        <div className="risk-label">Return Risk Level</div>
        <div className="risk-heading">{cfg.headline}</div>
        <div className="risk-subtext">{cfg.description}</div>

        <ProbabilityMeter probability={return_probability} riskLevel={riskLevel} />
      </div>

      <div className={`verdict-banner ${will_return ? 'returned' : 'not-returned'}`}>
        {will_return ? 'Model verdict: Return predicted' : 'Model verdict: No return predicted'}
      </div>

      {/* ── Metric chips ── */}
      <div className="metrics-row">
        <div className="metric-chip">
          <div className="metric-chip-value">{probabilityLabel}</div>
          <div className="metric-chip-label">Return Prob.</div>
        </div>
        <div className="metric-chip">
          <div className="metric-chip-value" style={{
            color: riskLevel === 'Low' ? 'var(--risk-low)' : riskLevel === 'Medium' ? 'var(--risk-medium)' : 'var(--risk-high)'
          }}>{riskLevel}</div>
          <div className="metric-chip-label">Risk Level</div>
        </div>
        <div className="metric-chip" title="Distance from the model’s decision threshold">
          <div className="metric-chip-value">{confidence}</div>
          <div className="metric-chip-label">Decision Strength</div>
        </div>
      </div>

      {/* ── Risk scale reference ── */}
      <div className="card" style={{ marginTop: 16, padding: '18px 22px' }}>
        <div className="section-title" style={{ marginBottom: 14, fontSize: 11 }}>Risk Scale Reference</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {[
            { level: 'Low', range: 'Below 30%', color: 'var(--risk-low)', bg: 'var(--risk-low-bg)', border: 'var(--risk-low-border)' },
            { level: 'Medium', range: '30% to below 60%', color: 'var(--risk-medium)', bg: 'var(--risk-medium-bg)', border: 'var(--risk-medium-border)' },
            { level: 'High', range: '60% and above', color: 'var(--risk-high)', bg: 'var(--risk-high-bg)', border: 'var(--risk-high-border)' },
          ].map(({ level, range, color, bg, border }) => {
            const isActive = riskLevel === level;
            return (
              <div
                key={level}
                style={{
                  flex: '1 1 120px',
                  background: bg,
                  border: `1px solid ${border}`,
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 14px',
                  textAlign: 'center',
                  opacity: isActive ? 1 : 0.4,
                  transform: isActive ? 'scale(1.04)' : 'scale(1)',
                  transition: 'all 0.3s ease',
                  boxShadow: isActive ? `0 0 16px ${border}` : 'none',
                }}
              >
                <div style={{ color, fontFamily: 'Space Grotesk', fontWeight: 700, fontSize: 15, marginBottom: 2 }}>{level}</div>
                <div style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{range}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Model strip ── */}
      <div className="model-strip" style={{ marginBottom: "10px" }}>
        <span>Powered by</span>
        <strong>{model_name}</strong>
        <span>·</span>
        <span>Model threshold {(threshold_used * 100).toFixed(0)}%</span>
      </div>
    </div>
  );
}
