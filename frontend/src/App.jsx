import { useEffect, useState } from 'react';
import { CircleAlert, Moon, PackageCheck, Sun } from 'lucide-react';
import { fetchModelInfo, predictReturn } from './api.js';
import { hasModelInputs } from './prediction-fields.js';
import PredictionForm from './components/PredictionForm.jsx';
import ProjectFooter from './components/ProjectFooter.jsx';
import ResultPanel from './components/ResultPanel.jsx';
import { Button } from './components/ui/button.jsx';

function initialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem('returniq-theme');
    if (stored === 'light' || stored === 'dark') return stored;
  } catch { /* The theme still works when storage is unavailable. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState(initialTheme);
  const [model, setModel] = useState({ info: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [isPredicting, setIsPredicting] = useState(false);
  const ThemeIcon = theme === 'dark' ? Sun : Moon;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { window.localStorage.setItem('returniq-theme', theme); } catch { /* Optional preference. */ }
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    fetchModelInfo(controller.signal).then(info => {
      if (!hasModelInputs(info)) throw new Error('The backend did not provide this form’s input limits. Start the updated backend and retry.');
      setModel({ info, error: '' });
    }).catch(error => {
      if (controller.signal.aborted) return;
      setModel({ info: null, error: error.message.startsWith('The backend')
        ? error.message : 'Could not load the model’s input limits. Check that the backend is running and retry.' });
    });
    return () => controller.abort();
  }, [attempt]);

  async function requestPrediction(payload) {
    setIsPredicting(true);
    setResult(null);
    try {
      setResult(await predictReturn(payload));
      if (window.matchMedia('(max-width: 850px)').matches) {
        document.getElementById('prediction-result')?.scrollIntoView({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
      }
    } finally {
      setIsPredicting(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href="./"><span className="brand-mark"><PackageCheck size={20} aria-hidden="true" /></span>Return<span className="brand-accent">IQ</span></a>
          <div className="header-actions">
            <span className="connection" role="status">
              <span className={model.info ? 'online' : model.error ? 'offline' : ''} aria-hidden="true" />
              {model.info ? 'Model ready' : model.error ? 'Model unavailable' : 'Connecting…'}
            </span>
            <Button variant="icon" type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              <ThemeIcon size={18} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>
      <main className="workspace">
        <div className="intro">
          <h1>Know the risk<br className="mobile-break" /> before you ship<span>.</span></h1>
          <p>Estimate the likelihood of a product return using order and product details.</p>
        </div>
        {model.error && <div className="connection-alert" role="alert">
          <CircleAlert size={19} aria-hidden="true" /><span>{model.error}</span>
          <Button variant="outline" onClick={() => {
            setModel({ info: null, error: '' });
            setAttempt(value => value + 1);
          }}>Retry connection</Button>
        </div>}
        <div className="workspace-grid">
          <PredictionForm modelInfo={model.info} isPredicting={isPredicting}
            onPredict={requestPrediction} onEdit={() => setResult(null)} />
          <ResultPanel modelInfo={model.info} result={result} isPredicting={isPredicting} />
        </div>
      </main>
      <ProjectFooter />
    </>
  );
}
