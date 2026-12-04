import { Link } from 'react-router-dom';
import './Footer.css';
function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">
        <nav className="footer-nav-links">
            <Link to="/about">About Us</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
        </nav>
        <nav className="social-links">
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer">
            Twitter
            </a>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer">
            Facebook
            </a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer">
            Instagram
            </a>
        </nav>
      </div>
      <div className="footer-bottom">    
        <nav className="contact-links">
            <a href="mailto:info@bulldozed.com">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
            </svg>
            info@bulldozed.com
            </a>
        </nav>
        <div>
            <p>
            &copy; {new Date().getFullYear()} Bulldozed.
            All rights reserved.
            </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;