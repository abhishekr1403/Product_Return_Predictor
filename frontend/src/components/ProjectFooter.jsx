import { ArrowUpRight } from 'lucide-react';
import { API_BASE } from '../api.js';

const repository = 'https://github.com/abhishekr1403/Product_Return_Predictor';

export default function ProjectFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-project">
          <p className="footer-title">Return<span className="brand-accent">IQ</span></p>
          <p>An order-time product return predictor for e-commerce.</p>
          <p>React · FastAPI · scikit-learn logistic regression</p>
        </div>
        <div className="footer-details">
          <nav className="footer-links" aria-label="Project links">
            <a href={repository}>GitHub repository <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a href={`${API_BASE}/docs`}>API documentation <ArrowUpRight size={14} aria-hidden="true" /></a>
          </nav>
          <p>Built by <a href="mailto:abhishekraveendran1403@gmail.com">Abhishek</a></p>
        </div>
      </div>
    </footer>
  );
}
