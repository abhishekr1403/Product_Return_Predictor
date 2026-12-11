import { ArrowDownRight, ArrowUpRight, Gauge } from 'lucide-react';
import { BlurFade } from './ui/blur-fade.jsx';

function formatProbability(probability) {
  if (probability < 0.0001) return '<0.01%';
  if (probability > 0.9999) return '>99.99%';
  return `${(probability * 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;
}

export default function ResultPanel({ result, isPredicting, modelInfo }) {
  const probability = result?.return_probability ?? 0;
  const band = probability < 0.3 ? 'low' : probability < 0.6 ? 'medium' : 'high';
  const threshold = (result?.threshold_used ?? modelInfo?.threshold) * 100;
  const VerdictIcon = result?.will_return ? ArrowUpRight : ArrowDownRight;

  return (
    <aside id="prediction-result" className="results" aria-label="Prediction">
      <section className={`risk-card ${result ? `risk-${band}` : ''}`} aria-live="polite" aria-busy={isPredicting}>
        <header className="risk-heading"><Gauge size={18} aria-hidden="true" /><h2>Return estimate</h2></header>
        <BlurFade key={result ? 'result' : 'empty'} className="gauge-wrapper">
          <div className="gauge" style={{ '--gauge-fill': `${probability * 270}deg` }}>
            <div className="gauge-ring" aria-hidden="true" />
            <div className="gauge-reading">
              <strong>{result ? formatProbability(probability) : '—'}</strong>
              <span>Return probability</span>
            </div>
            <div className="gauge-endpoints" aria-hidden="true"><span>0%</span><span>100%</span></div>
          </div>
          {result ? (
            <div className="verdict">
              <span className="verdict-icon"><VerdictIcon size={19} aria-hidden="true" /></span>
              <div><strong>{result.will_return ? 'Return predicted' : 'No return predicted'}</strong>
                <p>{band[0].toUpperCase() + band.slice(1)} risk · {result.confidence.toLowerCase()} decision strength</p></div>
            </div>
          ) : (
            <p className="gauge-placeholder">{isPredicting ? 'Calculating return risk…' : 'Complete the order details to see an estimate.'}</p>
          )}
        </BlurFade>
        {result && <p className="result-note">
          The model predicts a return at {threshold}% or above. Decision strength reflects distance from that cutoff.
        </p>}
      </section>
      {modelInfo && <section className="card model-card" id="model-facts" aria-labelledby="model-title">
        <h2 id="model-title">Model performance</h2>
        <p>{modelInfo.model_name} · Held-out test results</p>
        <dl className="model-metrics">
          {[
            ['Accuracy', modelInfo.accuracy],
            ['Return precision', modelInfo.precision],
            ['Return recall', modelInfo.recall],
          ].map(([name, score]) => (
            <div key={name}><dt>{name}</dt><dd>{(score * 100).toFixed(1)}%</dd></div>
          ))}
        </dl>
      </section>}
    </aside>
  );
}
